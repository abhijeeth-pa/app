from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import socketio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 24

security = HTTPBearer()

# Create Socket.IO server
sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins='*',
    logger=True,
    engineio_logger=True
)

# Create FastAPI app
app = FastAPI()
api_router = APIRouter(prefix="/api")

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    avatar_color: str = "#06B6D4"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Meeting(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    host_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    active: bool = True
    participants: List[str] = []

class MeetingCreate(BaseModel):
    name: str

class TokenResponse(BaseModel):
    token: str
    user: User

def create_jwt_token(user_id: str) -> str:
    payload = {
        'user_id': user_id,
        'exp': datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get('user_id')
        if not user_id:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

@api_router.post("/auth/signup", response_model=TokenResponse)
async def signup(user_input: UserCreate):
    existing = await db.users.find_one({"email": user_input.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = bcrypt.hashpw(user_input.password.encode('utf-8'), bcrypt.gensalt())
    user = User(email=user_input.email, name=user_input.name)
    user_dict = user.model_dump()
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    user_dict['password_hash'] = hashed.decode('utf-8')
    
    await db.users.insert_one(user_dict)
    token = create_jwt_token(user.id)
    
    return TokenResponse(token=token, user=user)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user_doc = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not bcrypt.checkpw(credentials.password.encode('utf-8'), user_doc['password_hash'].encode('utf-8')):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    user_doc.pop('password_hash', None)
    if isinstance(user_doc['created_at'], str):
        user_doc['created_at'] = datetime.fromisoformat(user_doc['created_at'])
    
    user = User(**user_doc)
    token = create_jwt_token(user.id)
    
    return TokenResponse(token=token, user=user)

@api_router.get("/auth/me", response_model=User)
async def get_current_user(user: User = Depends(verify_token)):
    return user

@api_router.post("/meetings", response_model=Meeting)
async def create_meeting(meeting_input: MeetingCreate, user: User = Depends(verify_token)):
    meeting = Meeting(name=meeting_input.name, host_id=user.id)
    meeting_dict = meeting.model_dump()
    meeting_dict['created_at'] = meeting_dict['created_at'].isoformat()
    
    await db.meetings.insert_one(meeting_dict)
    return meeting

@api_router.get("/meetings", response_model=List[Meeting])
async def get_meetings(user: User = Depends(verify_token)):
    meetings = await db.meetings.find({"active": True}, {"_id": 0}).to_list(100)
    for meeting in meetings:
        if isinstance(meeting['created_at'], str):
            meeting['created_at'] = datetime.fromisoformat(meeting['created_at'])
    return meetings

@api_router.get("/meetings/{meeting_id}", response_model=Meeting)
async def get_meeting(meeting_id: str, user: User = Depends(verify_token)):
    meeting = await db.meetings.find_one({"id": meeting_id}, {"_id": 0})
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if isinstance(meeting['created_at'], str):
        meeting['created_at'] = datetime.fromisoformat(meeting['created_at'])
    return Meeting(**meeting)

@api_router.put("/users/avatar")
async def update_avatar(avatar_color: str, user: User = Depends(verify_token)):
    await db.users.update_one({"id": user.id}, {"$set": {"avatar_color": avatar_color}})
    return {"success": True}

active_users = {}

@sio.event
async def connect(sid, environ):
    print(f"Client connected: {sid}")

@sio.event
async def disconnect(sid):
    print(f"Client disconnected: {sid}")
    if sid in active_users:
        user_data = active_users[sid]
        meeting_id = user_data.get('meeting_id')
        if meeting_id:
            await sio.emit('user-left', {'userId': user_data['user_id']}, room=meeting_id, skip_sid=sid)
        del active_users[sid]

@sio.event
async def join_meeting(sid, data):
    meeting_id = data.get('meetingId')
    user_id = data.get('userId')
    user_name = data.get('userName')
    avatar_color = data.get('avatarColor', '#06B6D4')
    
    await sio.enter_room(sid, meeting_id)
    active_users[sid] = {
        'user_id': user_id,
        'meeting_id': meeting_id,
        'user_name': user_name,
        'avatar_color': avatar_color
    }
    
    room_users = []
    for user_sid, user_data in active_users.items():
        if user_data.get('meeting_id') == meeting_id:
            room_users.append({
                'userId': user_data['user_id'],
                'userName': user_data['user_name'],
                'avatarColor': user_data['avatar_color'],
                'sid': user_sid
            })
    
    await sio.emit('user-joined', {
        'userId': user_id,
        'userName': user_name,
        'avatarColor': avatar_color,
        'sid': sid
    }, room=meeting_id, skip_sid=sid)
    
    await sio.emit('room-users', {'users': room_users}, room=sid)

@sio.event
async def webrtc_offer(sid, data):
    target_sid = data.get('targetSid')
    if target_sid:
        await sio.emit('webrtc-offer', {
            'offer': data.get('offer'),
            'fromSid': sid,
            'fromUserId': data.get('fromUserId')
        }, room=target_sid)

@sio.event
async def webrtc_answer(sid, data):
    target_sid = data.get('targetSid')
    if target_sid:
        await sio.emit('webrtc-answer', {
            'answer': data.get('answer'),
            'fromSid': sid
        }, room=target_sid)

@sio.event
async def webrtc_ice_candidate(sid, data):
    target_sid = data.get('targetSid')
    if target_sid:
        await sio.emit('webrtc-ice-candidate', {
            'candidate': data.get('candidate'),
            'fromSid': sid
        }, room=target_sid)

@sio.event
async def update_position(sid, data):
    if sid in active_users:
        meeting_id = active_users[sid].get('meeting_id')
        if meeting_id:
            await sio.emit('user-position', {
                'userId': active_users[sid]['user_id'],
                'position': data.get('position'),
                'rotation': data.get('rotation')
            }, room=meeting_id, skip_sid=sid)

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Mount Socket.IO app
socket_app = socketio.ASGIApp(sio, other_asgi_app=app, socketio_path='socket.io')