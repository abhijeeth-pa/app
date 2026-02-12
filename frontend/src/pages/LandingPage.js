import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Headset, Users, Radio, Globe } from 'lucide-react';
import { motion } from 'framer-motion';

const LandingPage = () => {
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const handleGetStarted = () => {
    const token = localStorage.getItem('orbital_token');
    if (token) {
      navigate('/dashboard');
    } else {
      navigate('/auth');
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background with image */}
      <div 
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: 'url(https://images.unsplash.com/photo-1459550532302-ba13832edcdf?crop=entropy&cs=srgb&fm=jpg&q=85)',
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/20 via-purple-500/10 to-[#030712]"></div>
        <div className="absolute inset-0 bg-[#030712]/60"></div>
      </div>

      {/* Navigation */}
      <nav className="relative z-10 p-6 md:p-12">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-purple-500 flex items-center justify-center">
              <Headset className="w-6 h-6 text-black" />
            </div>
            <span className="text-2xl font-black tracking-tighter uppercase">Orbital Meet</span>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Button 
              onClick={handleGetStarted}
              variant="ghost"
              className="hover:bg-white/10 text-white"
              data-testid="nav-get-started-btn"
            >
              Get Started
            </Button>
          </motion.div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 pt-12 md:pt-24 pb-24">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: isVisible ? 1 : 0, y: isVisible ? 0 : 30 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="text-center max-w-5xl mx-auto"
        >
          <h1 className="text-6xl md:text-8xl font-black tracking-tighter uppercase mb-6 bg-gradient-to-r from-cyan-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
            Step Into The Digital Campus
          </h1>
          <p className="text-lg md:text-2xl text-white/70 font-light leading-relaxed mb-12 max-w-3xl mx-auto">
            Experience meetings like never before. Immersive VR classrooms with spatial audio, 
            real-time interaction, and avatar presence.
          </p>
          <Button 
            onClick={handleGetStarted}
            size="lg"
            data-testid="hero-get-started-btn"
            className="bg-cyan-500 text-black hover:bg-cyan-400 shadow-[0_0_30px_-5px_rgba(6,182,212,0.6)] transition-all duration-300 hover:scale-105 active:scale-95 font-bold uppercase tracking-wider px-12 py-6 rounded-full text-lg"
          >
            Launch Experience
          </Button>
        </motion.div>

        {/* Features Grid */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: isVisible ? 1 : 0, y: isVisible ? 0 : 40 }}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-24"
        >
          <FeatureCard
            icon={<Globe className="w-8 h-8" />}
            title="WebXR Compatible"
            description="Works on Meta Quest, desktop, and mobile browsers. No app installation required."
          />
          <FeatureCard
            icon={<Radio className="w-8 h-8" />}
            title="Spatial Audio"
            description="Hear participants based on their position in 3D space. Just like real life."
          />
          <FeatureCard
            icon={<Users className="w-8 h-8" />}
            title="Avatar Presence"
            description="Be represented as a 3D avatar. Express yourself with position and movement."
          />
        </motion.div>
      </div>

      {/* Footer */}
      <div className="relative z-10 border-t border-white/10 py-8">
        <div className="max-w-7xl mx-auto px-6 md:px-12 text-center text-white/50 text-sm font-mono tracking-widest uppercase">
          Powered by WebXR & WebRTC Technology
        </div>
      </div>
    </div>
  );
};

const FeatureCard = ({ icon, title, description }) => {
  return (
    <div className="bg-slate-950/30 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 hover:border-cyan-500/50 transition-all duration-500 group relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
      <div className="relative z-10">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center mb-6 text-cyan-400 group-hover:scale-110 transition-transform duration-300">
          {icon}
        </div>
        <h3 className="text-2xl font-bold tracking-wide mb-3">{title}</h3>
        <p className="text-white/60 leading-relaxed">{description}</p>
      </div>
    </div>
  );
};

export default LandingPage;