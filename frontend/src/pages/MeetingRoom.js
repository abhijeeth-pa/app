import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Sky } from '@react-three/drei';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';
import { Mic, MicOff, PhoneOff, Maximize, Users } from 'lucide-react';
import io from 'socket.io-client';
import SimplePeer from 'simple-peer';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Avatar = ({ position, color, label, isLocal }) => {
  return (
    <group position={position}>
      {/* Body */}
      <mesh position={[0, 1, 0]}>
        <capsuleGeometry args={[0.3, 1, 8, 16]} />
        <meshStandardMaterial color={color} metalness={0.3} roughness={0.7} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 2.2, 0]}>
        <sphereGeometry args={[0.35, 32, 32]} />
        <meshStandardMaterial color={color} metalness={0.3} roughness={0.7} />
      </mesh>
      {/* Glow effect for local user */}
      {isLocal && (
        <pointLight position={[0, 1.5, 0]} intensity={2} color={color} distance={3} />
      )}
    </group>
  );
};

const Classroom = ({ participants }) => {
  return (
    <>
      <Sky sunPosition={[100, 20, 100]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1} castShadow />
      
      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color="#1e293b" metalness={0.1} roughness={0.8} />
      </mesh>
      
      {/* Grid */}
      <Grid 
        args={[50, 50]} 
        cellSize={1} 
        cellColor="#06b6d4" 
        sectionSize={5} 
        sectionColor="#7c3aed"
        fadeDistance={30}
        fadeStrength={1}
        position={[0, 0.01, 0]}
      />
      
      {/* Participants */}
      {participants.map((participant, index) => (
        <Avatar
          key={participant.userId}
          position={participant.position || [index * 2 - 2, 0, 0]}
          color={participant.avatarColor}
          label={participant.userName}
          isLocal={participant.isLocal}
        />
      ))}
      
      {/* Whiteboard */}
      <mesh position={[0, 2.5, -8]}>
        <boxGeometry args={[8, 4, 0.2]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      
      <OrbitControls 
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={3}
        maxDistance={20}
        maxPolarAngle={Math.PI / 2}
      />
    </>
  );
};

const MeetingRoom = () => {
  const { meetingId } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [meeting, setMeeting] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [isVRMode, setIsVRMode] = useState(false);
  
  const socketRef = useRef(null);
  const peersRef = useRef({});
  const localStreamRef = useRef(null);
  const audioContextRef = useRef(null);
  const spatialNodesRef = useRef({});

  useEffect(() => {
    loadMeetingData();
    initializeMedia();
    
    return () => {
      cleanup();
    };
  }, []);

  const loadMeetingData = async () => {
    try {
      const token = localStorage.getItem('orbital_token');
      const userResponse = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(userResponse.data);

      const meetingResponse = await axios.get(`${API}/meetings/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMeeting(meetingResponse.data);

      connectToSocket(userResponse.data);
    } catch (error) {
      toast.error('Failed to load meeting');
      navigate('/dashboard');
    }
  };

  const initializeMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = stream;
      
      // Initialize Web Audio API for spatial audio
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      
      toast.success('Microphone connected');
    } catch (error) {
      toast.error('Microphone access denied');
    }
  };

  const connectToSocket = (userData) => {
    socketRef.current = io(BACKEND_URL, {
      transports: ['websocket', 'polling']
    });

    socketRef.current.on('connect', () => {
      console.log('Socket connected');
      socketRef.current.emit('join_meeting', {
        meetingId,
        userId: userData.id,
        userName: userData.name,
        avatarColor: userData.avatar_color
      });
    });

    socketRef.current.on('room-users', (data) => {
      console.log('Room users:', data.users);
      const otherUsers = data.users.filter(u => u.userId !== userData.id);
      
      // Create peer connections for existing users
      otherUsers.forEach(otherUser => {
        createPeerConnection(otherUser, true);
      });
      
      updateParticipants(userData, data.users);
    });

    socketRef.current.on('user-joined', (data) => {
      console.log('User joined:', data);
      if (data.userId !== userData.id) {
        createPeerConnection(data, false);
      }
      addParticipant(data);
    });

    socketRef.current.on('user-left', (data) => {
      console.log('User left:', data);
      if (peersRef.current[data.userId]) {
        peersRef.current[data.userId].destroy();
        delete peersRef.current[data.userId];
      }
      removeParticipant(data.userId);
    });

    socketRef.current.on('webrtc-offer', async (data) => {
      handleWebRTCOffer(data);
    });

    socketRef.current.on('webrtc-answer', async (data) => {
      handleWebRTCAnswer(data);
    });

    socketRef.current.on('webrtc-ice-candidate', async (data) => {
      handleICECandidate(data);
    });

    socketRef.current.on('user-position', (data) => {
      updateParticipantPosition(data.userId, data.position, data.rotation);
    });
  };

  const createPeerConnection = (otherUser, initiator) => {
    if (peersRef.current[otherUser.userId]) return;

    const peer = new SimplePeer({
      initiator,
      stream: localStreamRef.current,
      trickle: true
    });

    peer.on('signal', (signal) => {
      if (initiator) {
        socketRef.current.emit('webrtc_offer', {
          targetSid: otherUser.sid,
          offer: signal,
          fromUserId: user.id
        });
      } else {
        socketRef.current.emit('webrtc_answer', {
          targetSid: otherUser.sid,
          answer: signal
        });
      }
    });

    peer.on('stream', (remoteStream) => {
      console.log('Received remote stream from:', otherUser.userId);
      setupSpatialAudio(otherUser.userId, remoteStream);
    });

    peer.on('error', (err) => {
      console.error('Peer error:', err);
    });

    peersRef.current[otherUser.userId] = peer;
  };

  const handleWebRTCOffer = async (data) => {
    if (!peersRef.current[data.fromUserId]) {
      const peer = new SimplePeer({
        initiator: false,
        stream: localStreamRef.current,
        trickle: true
      });

      peer.on('signal', (signal) => {
        socketRef.current.emit('webrtc_answer', {
          targetSid: data.fromSid,
          answer: signal
        });
      });

      peer.on('stream', (remoteStream) => {
        console.log('Received stream from offer');
        setupSpatialAudio(data.fromUserId, remoteStream);
      });

      peersRef.current[data.fromUserId] = peer;
      peer.signal(data.offer);
    }
  };

  const handleWebRTCAnswer = (data) => {
    const peer = Object.values(peersRef.current).find(p => !p._pc.remoteDescription);
    if (peer) {
      peer.signal(data.answer);
    }
  };

  const handleICECandidate = (data) => {
    const peer = peersRef.current[data.fromUserId];
    if (peer) {
      peer.signal(data.candidate);
    }
  };

  const setupSpatialAudio = (userId, stream) => {
    if (!audioContextRef.current) return;

    const audioContext = audioContextRef.current;
    const source = audioContext.createMediaStreamSource(stream);
    const panner = audioContext.createPanner();
    
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1;
    panner.maxDistance = 10000;
    panner.rolloffFactor = 1;
    panner.coneInnerAngle = 360;
    panner.coneOuterAngle = 0;
    panner.coneOuterGain = 0;

    source.connect(panner);
    panner.connect(audioContext.destination);

    spatialNodesRef.current[userId] = { panner, source };
  };

  const updateParticipants = (currentUser, users) => {
    const participantsList = [
      {
        userId: currentUser.id,
        userName: currentUser.name,
        avatarColor: currentUser.avatar_color,
        isLocal: true,
        position: [0, 0, 2]
      },
      ...users.filter(u => u.userId !== currentUser.id).map((u, index) => ({
        userId: u.userId,
        userName: u.userName,
        avatarColor: u.avatarColor,
        isLocal: false,
        position: [(index + 1) * 2 - 2, 0, 0]
      }))
    ];
    setParticipants(participantsList);
  };

  const addParticipant = (data) => {
    setParticipants(prev => {
      if (prev.find(p => p.userId === data.userId)) return prev;
      return [...prev, {
        userId: data.userId,
        userName: data.userName,
        avatarColor: data.avatarColor,
        isLocal: false,
        position: [prev.length * 2, 0, 0]
      }];
    });
  };

  const removeParticipant = (userId) => {
    setParticipants(prev => prev.filter(p => p.userId !== userId));
    if (spatialNodesRef.current[userId]) {
      spatialNodesRef.current[userId].source.disconnect();
      spatialNodesRef.current[userId].panner.disconnect();
      delete spatialNodesRef.current[userId];
    }
  };

  const updateParticipantPosition = (userId, position, rotation) => {
    setParticipants(prev => prev.map(p => 
      p.userId === userId ? { ...p, position } : p
    ));
    
    // Update spatial audio position
    if (spatialNodesRef.current[userId]) {
      const panner = spatialNodesRef.current[userId].panner;
      panner.positionX.value = position[0];
      panner.positionY.value = position[1];
      panner.positionZ.value = position[2];
    }
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      audioTrack.enabled = !audioTrack.enabled;
      setIsMuted(!audioTrack.enabled);
      toast.success(audioTrack.enabled ? 'Microphone on' : 'Microphone muted');
    }
  };

  const leaveMeeting = () => {
    cleanup();
    navigate('/dashboard');
  };

  const toggleVRMode = async () => {
    if (!navigator.xr) {
      toast.error('WebXR not supported on this device');
      return;
    }
    
    try {
      const supported = await navigator.xr.isSessionSupported('immersive-vr');
      if (supported) {
        setIsVRMode(!isVRMode);
        toast.success('VR mode ' + (isVRMode ? 'disabled' : 'enabled'));
      } else {
        toast.error('VR not available');
      }
    } catch (error) {
      toast.error('Failed to enter VR mode');
    }
  };

  const cleanup = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
    }
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    Object.values(peersRef.current).forEach(peer => peer.destroy());
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
  };

  if (!meeting || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl font-bold">Loading meeting...</div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen relative overflow-hidden bg-[#030712]">
      {/* 3D Canvas */}
      <Canvas
        camera={{ position: [0, 3, 8], fov: 60 }}
        shadows
        className="vr-canvas"
      >
        <Classroom participants={participants} />
      </Canvas>

      {/* HUD Overlay */}
      <div className="hud-overlay top-6 left-6">
        <div className="bg-slate-950/40 backdrop-blur-2xl border border-white/10 rounded-2xl px-6 py-4">
          <h2 className="text-xl font-bold mb-1">{meeting.name}</h2>
          <div className="flex items-center gap-2 text-sm text-white/60">
            <Users className="w-4 h-4" />
            <span>{participants.length} participant{participants.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
      </div>

      {/* Participants List */}
      <div className="hud-overlay top-6 right-6 max-h-[60vh] overflow-y-auto">
        <div className="bg-slate-950/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-4 space-y-2">
          {participants.map(p => (
            <div key={p.userId} className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5">
              <div 
                className="w-8 h-8 rounded-full"
                style={{ backgroundColor: p.avatarColor }}
              />
              <div>
                <div className="text-sm font-semibold">{p.userName}</div>
                {p.isLocal && <div className="text-xs text-cyan-400">You</div>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="hud-overlay bottom-6 left-1/2 transform -translate-x-1/2">
        <div className="bg-slate-950/40 backdrop-blur-2xl border border-white/10 rounded-full px-6 py-4 flex items-center gap-4">
          <Button
            onClick={toggleMute}
            data-testid="mute-toggle-btn"
            size="lg"
            variant={isMuted ? "destructive" : "default"}
            className="rounded-full w-14 h-14 p-0"
          >
            {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          </Button>
          
          <Button
            onClick={toggleVRMode}
            data-testid="vr-mode-toggle-btn"
            size="lg"
            variant="outline"
            className="rounded-full w-14 h-14 p-0 border-white/10 hover:bg-cyan-500/20"
          >
            <Maximize className="w-6 h-6" />
          </Button>
          
          <Button
            onClick={leaveMeeting}
            data-testid="leave-meeting-btn"
            size="lg"
            variant="destructive"
            className="rounded-full w-14 h-14 p-0 bg-red-600 hover:bg-red-700"
          >
            <PhoneOff className="w-6 h-6" />
          </Button>
        </div>
      </div>

      {/* Instructions */}
      <div className="hud-overlay bottom-6 left-6">
        <div className="bg-slate-950/40 backdrop-blur-2xl border border-white/10 rounded-2xl px-4 py-3 text-xs font-mono text-white/60">
          <div>ORBIT: Right Click + Drag</div>
          <div>PAN: Middle Click + Drag</div>
          <div>ZOOM: Scroll Wheel</div>
        </div>
      </div>
    </div>
  );
};

export default MeetingRoom;