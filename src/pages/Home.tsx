import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Rocket, Target, Users, Play, Trophy, HelpCircle, MessageCircle, Heart, Lightbulb } from 'lucide-react';
import CreateGameModal from '../components/home/CreateGameModal';
import JoinGameModal from '../components/home/JoinGameModal';
import ReflectionSetup from '../components/home/ReflectionSetup';

export default function Home() {
  const [isJoinModalOpen, setJoinModalOpen] = useState(false);
  const [isCreateModalOpen, setCreateModalOpen] = useState(false);
  const [reflectionOpen, setReflectionOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 sm:p-12">
      {/* Header */}
      <div className="absolute top-8 left-8 flex items-center gap-3">
        <h1 className="font-display text-2xl gradient-text tracking-tighter">STRANGER GUESS</h1>
        <span className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground opacity-50">Juego para convivir</span>
      </div>

      <div className="w-full max-w-4xl flex flex-col items-center text-center space-y-12 mb-20">
        {/* Hero Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-1.5 text-[10px] uppercase font-bold tracking-widest text-muted-foreground">
            <span>🎮</span> Para 2 a 24 jugadores · Para jugar en familia
          </div>

          <h2 className="font-display text-6xl sm:text-8xl flex flex-col leading-[0.9] tracking-tight">
            <span className="gradient-text neon-text-purple">¿QUÉ TANTO</span>
            <span className="text-white">CONOCES A</span>
            <span className="gradient-text neon-text-cyan uppercase">TU FAMILIA?</span>
          </h2>

          <p className="text-muted-foreground text-lg sm:text-xl max-w-xl mx-auto font-medium">
            Responde sin decir quién eres. Adivina quién dijo qué y conoce mejor a tu familia.
          </p>
        </motion.div>

        {/* CTAs */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col sm:flex-row gap-4 w-full max-w-md"
        >
          <button 
            onClick={() => setCreateModalOpen(true)}
            className="flex-1 bg-primary hover:bg-primary/90 text-white font-display text-2xl py-4 rounded-2xl transition-all shadow-xl hover:scale-105 active:scale-95 flex items-center justify-center gap-2"
          >
            <Rocket className="w-6 h-6" />
            Juego clásico
          </button>
          <button 
            onClick={() => setJoinModalOpen(true)}
            className="flex-1 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-display text-2xl py-4 rounded-2xl transition-all shadow-xl hover:scale-105 active:scale-95 flex items-center justify-center gap-2"
          >
            <Target className="w-6 h-6" />
            Unirme al juego
          </button>
        </motion.div>

        <button onClick={() => setReflectionOpen(true)} className="glass rounded-3xl p-6 w-full max-w-xl text-left hover:border-cyan-400/50 transition-colors">
          <span className="text-cyan-300 text-sm uppercase tracking-widest">Para compartir en familia</span>
          <h3 className="font-display text-3xl mt-2">Una pregunta + reflexión</h3>
          <p className="text-white/65 mt-2">Una pregunta para responder, adivinar y compartir lo que nos ilusiona.</p>
        </button>
        {/* Feature Cards */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full"
        >
          {[
            { icon: <HelpCircle className="w-6 h-6 text-purple-400" />, title: "Responde de forma anónima" },
            { icon: <MessageCircle className="w-6 h-6 text-cyan-400" />, title: "Adivina quién lo dijo" },
            { icon: <Trophy className="w-6 h-6 text-pink-400" />, title: "Suma puntos" }
          ].map((feature, i) => (
            <div key={i} className="glass p-6 rounded-3xl flex flex-col items-center gap-3 group hover:border-white/20 transition-colors cursor-default">
              <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform">
                {feature.icon}
              </div>
              <span className="font-display text-xl tracking-wide uppercase">{feature.title}</span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* How It Works Section */}
      <div className="w-full max-w-6xl space-y-12 mb-32">
        <h3 className="font-display text-5xl text-center tracking-tight">CÓMO SE JUEGA</h3>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-6">
          {[
            { step: '01', icon: '🏠', title: "El anfitrión crea una sala", desc: "Configura el juego y comparte el código de sala con tu familia." },
            { step: '02', icon: '📱', title: "Todos entran desde su celular", desc: "Escanea el QR o escribe el código de 6 caracteres. Elige tu nombre y avatar." },
            { step: '03', icon: '✍️', title: "Responde de forma anónima", desc: "Aparece una pregunta. Cada quien escribe su respuesta en secreto desde su celular." },
            { step: '04', icon: '🔍', title: "Adivinamos quién dijo qué", desc: "Las respuestas aparecen una por una en la televisión. Vota por quien crees que la escribió." },
            { step: '05', icon: '🏆', title: "Suma puntos y sigue jugando", desc: "Gana puntos al adivinar o despistar a los demás. ¡Gana quien sume más!" }
          ].map((item, i) => (
            <div key={i} className="glass p-6 rounded-3xl space-y-4 flex flex-col items-center text-center">
              <span className="text-4xl">{item.icon}</span>
              <span className="font-display text-2xl text-primary">{item.step}</span>
              <h4 className="font-display text-xl tracking-wide">{item.title}</h4>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {reflectionOpen && <ReflectionSetup onClose={() => setReflectionOpen(false)} />}
        {isCreateModalOpen && (
          <CreateGameModal onClose={() => setCreateModalOpen(false)} />
        )}
        {isJoinModalOpen && (
          <JoinGameModal onClose={() => setJoinModalOpen(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
