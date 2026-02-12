import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { toast } from 'sonner';
import { Plus, LogOut, Video, Headset, Clock } from 'lucide-react';
import axios from 'axios';
import { motion } from 'framer-motion';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [newMeetingName, setNewMeetingName] = useState('');
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [joinMeetingId, setJoinMeetingId] = useState('');

  useEffect(() => {
    loadUser();
    loadMeetings();
  }, []);

  const loadUser = async () => {
    try {
      const token = localStorage.getItem('orbital_token');
      const response = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(response.data);
    } catch (error) {
      toast.error('Session expired');
      navigate('/auth');
    }
  };

  const loadMeetings = async () => {
    try {
      const token = localStorage.getItem('orbital_token');
      const response = await axios.get(`${API}/meetings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMeetings(response.data);
    } catch (error) {
      console.error('Failed to load meetings:', error);
    } finally {
      setLoading(false);
    }
  };

  const createMeeting = async () => {
    if (!newMeetingName.trim()) {
      toast.error('Please enter a meeting name');
      return;
    }

    try {
      const token = localStorage.getItem('orbital_token');
      const response = await axios.post(
        `${API}/meetings`,
        { name: newMeetingName },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Meeting created!');
      setCreateDialogOpen(false);
      setNewMeetingName('');
      navigate(`/meeting/${response.data.id}`);
    } catch (error) {
      toast.error('Failed to create meeting');
    }
  };

  const joinMeeting = async () => {
    if (!joinMeetingId.trim()) {
      toast.error('Please enter a meeting ID');
      return;
    }
    navigate(`/meeting/${joinMeetingId}`);
  };

  const handleLogout = () => {
    localStorage.removeItem('orbital_token');
    localStorage.removeItem('orbital_user');
    toast.success('Logged out successfully');
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl font-bold">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Header */}
      <nav className="border-b border-white/10 backdrop-blur-xl bg-slate-950/40 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-purple-500 flex items-center justify-center">
              <Headset className="w-6 h-6 text-black" />
            </div>
            <span className="text-xl font-black tracking-tighter uppercase">Orbital Meet</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-white/70">Welcome, <span className="text-cyan-400 font-semibold">{user?.name}</span></div>
            <Button
              onClick={handleLogout}
              data-testid="logout-btn"
              variant="ghost"
              size="sm"
              className="hover:bg-white/10"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-4xl md:text-5xl font-bold mb-3">Mission Control</h1>
          <p className="text-white/60 text-lg mb-12">Create or join a virtual meeting space</p>
        </motion.div>

        {/* Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="bg-slate-950/30 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 hover:border-cyan-500/50 transition-all duration-300 cursor-pointer group"
                data-testid="create-meeting-card"
              >
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform duration-300">
                    <Plus className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold mb-2">Create Meeting</h3>
                    <p className="text-white/60">Start a new VR meeting room</p>
                  </div>
                </div>
              </motion.div>
            </DialogTrigger>
            <DialogContent className="bg-slate-950/95 backdrop-blur-2xl border-white/10">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold">Create New Meeting</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="meeting-name">Meeting Name</Label>
                  <Input
                    id="meeting-name"
                    data-testid="meeting-name-input"
                    placeholder="e.g., Team Standup"
                    value={newMeetingName}
                    onChange={(e) => setNewMeetingName(e.target.value)}
                    className="bg-slate-950/50 border-white/10 focus:border-cyan-500/50"
                  />
                </div>
                <Button
                  onClick={createMeeting}
                  data-testid="create-meeting-btn"
                  className="w-full bg-cyan-500 text-black hover:bg-cyan-400 font-bold uppercase tracking-wider rounded-full py-6"
                >
                  Create & Join
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="bg-slate-950/30 backdrop-blur-2xl border border-white/10 rounded-3xl p-8"
          >
            <div className="flex items-start gap-4 mb-6">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center text-purple-400">
                <Video className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-2xl font-bold mb-2">Join Meeting</h3>
                <p className="text-white/60">Enter a meeting ID</p>
              </div>
            </div>
            <div className="space-y-4">
              <Input
                placeholder="Meeting ID"
                data-testid="join-meeting-input"
                value={joinMeetingId}
                onChange={(e) => setJoinMeetingId(e.target.value)}
                className="bg-slate-950/50 border-white/10 focus:border-purple-500/50"
              />
              <Button
                onClick={joinMeeting}
                data-testid="join-meeting-btn"
                className="w-full bg-purple-600 hover:bg-purple-500 font-bold uppercase tracking-wider rounded-full py-6"
              >
                Join
              </Button>
            </div>
          </motion.div>
        </div>

        {/* Active Meetings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <h2 className="text-3xl font-bold mb-6">Active Meetings</h2>
          {meetings.length === 0 ? (
            <div className="bg-slate-950/30 backdrop-blur-2xl border border-white/10 rounded-3xl p-12 text-center">
              <p className="text-white/60 text-lg">No active meetings. Create one to get started!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {meetings.map((meeting) => (
                <div
                  key={meeting.id}
                  className="bg-slate-950/30 backdrop-blur-2xl border border-white/10 rounded-2xl p-6 hover:border-cyan-500/50 transition-all duration-300 cursor-pointer"
                  onClick={() => navigate(`/meeting/${meeting.id}`)}
                  data-testid={`meeting-card-${meeting.id}`}
                >
                  <h3 className="text-xl font-bold mb-2">{meeting.name}</h3>
                  <div className="flex items-center gap-2 text-sm text-white/60">
                    <Clock className="w-4 h-4" />
                    <span>{new Date(meeting.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Dashboard;