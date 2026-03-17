import React, { useEffect, useRef, useState } from 'react';
import { 
  CANVAS_WIDTH, 
  CANVAS_HEIGHT, 
  GRAVITY, 
  JUMP_FORCE, 
  PLAYER_SPEED, 
  PLAYER_WIDTH, 
  PLAYER_HEIGHT,
  BASE_WIDTH,
  BASE_HEIGHT,
  BASE_HEALTH,
  SPAWN_INTERVAL,
  MINION_WIDTH,
  MINION_HEIGHT,
  MINION_SPEED,
  MINION_DAMAGE,
  MINION_HEALTH,
  TOWER_WIDTH,
  TOWER_HEIGHT,
  TOWER_RANGE,
  TOWER_DAMAGE,
  TOWER_FIRE_RATE,
  TOWER_COST,
  GOLD_PER_KILL,
  GOLD_PASSIVE_RATE,
  PUZZLE_WIDTH,
  PUZZLE_HEIGHT,
  PUZZLE_COOLDOWN
} from '../constants';
import { Team, Player, Minion, Tower, Base, PuzzleArea, GameState } from '../types';
import { Trophy, Coins, Zap, Shield, Sword, RefreshCw } from 'lucide-react';

const Game: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [winner, setWinner] = useState<Team | null>(null);
  const [showPuzzle, setShowPuzzle] = useState<{ team: Team; type: string } | null>(null);
  const [showPowerUpChoice, setShowPowerUpChoice] = useState<{ team: Team } | null>(null);
  const [puzzleAnswer, setPuzzleAnswer] = useState('');
  const [currentPuzzle, setCurrentPuzzle] = useState<{ question: string; answer: string } | null>(null);

  // Game state ref for the loop
  const stateRef = useRef<GameState>({
    players: [
      { id: 'p1', x: 150, y: 400, width: PLAYER_WIDTH, height: PLAYER_HEIGHT, team: 'left', health: 100, maxHealth: 100, vx: 0, vy: 0, isGrounded: false, gold: 100, powerUpLevel: 1, lastAttackTime: 0 },
      { id: 'p2', x: 1000, y: 400, width: PLAYER_WIDTH, height: PLAYER_HEIGHT, team: 'right', health: 100, maxHealth: 100, vx: 0, vy: 0, isGrounded: false, gold: 100, powerUpLevel: 1, lastAttackTime: 0 }
    ],
    minions: [],
    towers: [],
    bases: [
      { id: 'b1', x: 0, y: CANVAS_HEIGHT - BASE_HEIGHT, width: BASE_WIDTH, height: BASE_HEIGHT, team: 'left', health: BASE_HEALTH, maxHealth: BASE_HEALTH, spawnTimer: 0 },
      { id: 'b2', x: CANVAS_WIDTH - BASE_WIDTH, y: CANVAS_HEIGHT - BASE_HEIGHT, width: BASE_WIDTH, height: BASE_HEIGHT, team: 'right', health: BASE_HEALTH, maxHealth: BASE_HEALTH, spawnTimer: 0 }
    ],
    puzzles: [
      { id: 'pz1', x: 300, y: 300, width: PUZZLE_WIDTH, height: PUZZLE_HEIGHT, active: true, type: 'math', team: 'left' },
      { id: 'pz2', x: 820, y: 300, width: PUZZLE_WIDTH, height: PUZZLE_HEIGHT, active: true, type: 'math', team: 'right' }
    ],
    gold: { left: 100, right: 100 },
    winner: null,
    isPaused: false
  });

  const keys = useRef<Set<string>>(new Set());

  // Platforms
  const platforms = [
    { x: 0, y: CANVAS_HEIGHT - 40, width: CANVAS_WIDTH, height: 40 }, // Ground
    { x: 250, y: 450, width: 200, height: 20 },
    { x: 750, y: 450, width: 200, height: 20 },
    { x: 500, y: 350, width: 200, height: 20 },
    { x: 250, y: 250, width: 150, height: 20 },
    { x: 800, y: 250, width: 150, height: 20 }
  ];

  // Tower slots
  const towerSlots = [
    { x: 400, y: CANVAS_HEIGHT - 100, team: 'left' as Team },
    { x: 760, y: CANVAS_HEIGHT - 100, team: 'right' as Team },
    { x: 580, y: 290, team: 'neutral' as Team }
  ];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        e.preventDefault();
      }
      keys.current.add(e.code);
    };
    const handleKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastTime = performance.now();
    let animationFrameId: number;

    const loop = (time: number) => {
      const dt = time - lastTime;
      lastTime = time;

      if (!stateRef.current.winner && !stateRef.current.isPaused) {
        update(dt);
      }
      render(ctx);
      
      // Update React state for UI (limited frequency)
      if (Math.random() < 0.1) {
        setGameState({ ...stateRef.current });
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  const update = (dt: number) => {
    const state = stateRef.current;

    // 1. Update Players
    state.players.forEach((p, i) => {
      // Input
      const leftKey = i === 0 ? 'KeyA' : 'ArrowLeft';
      const rightKey = i === 0 ? 'KeyD' : 'ArrowRight';
      const jumpKey = i === 0 ? 'KeyW' : 'ArrowUp';
      const interactKey = i === 0 ? 'Space' : 'Enter';

      if (keys.current.has(leftKey)) p.vx = -PLAYER_SPEED;
      else if (keys.current.has(rightKey)) p.vx = PLAYER_SPEED;
      else p.vx *= 0.8;

      if (keys.current.has(jumpKey) && p.isGrounded) {
        p.vy = JUMP_FORCE;
        p.isGrounded = false;
      }

      // Physics
      p.vy += GRAVITY;
      p.x += p.vx;
      p.y += p.vy;

      // Collision with platforms
      p.isGrounded = false;
      platforms.forEach(plat => {
        if (p.x < plat.x + plat.width && p.x + p.width > plat.x &&
            p.y + p.height > plat.y && p.y + p.height < plat.y + plat.height + p.vy) {
          p.y = plat.y - p.height;
          p.vy = 0;
          p.isGrounded = true;
        }
      });

      // Bounds
      if (p.x < 0) p.x = 0;
      if (p.x > CANVAS_WIDTH - p.width) p.x = CANVAS_WIDTH - p.width;

      // Interaction
      if (keys.current.has(interactKey)) {
        // Check tower slots
        towerSlots.forEach(slot => {
          const dist = Math.hypot(p.x + p.width/2 - slot.x, p.y + p.height/2 - slot.y);
          if (dist < 60 && p.gold >= TOWER_COST) {
            // Build tower if none exists
            const existing = state.towers.find(t => t.x === slot.x && t.y === slot.y - TOWER_HEIGHT);
            if (!existing) {
              state.towers.push({
                id: Math.random().toString(),
                x: slot.x,
                y: slot.y - TOWER_HEIGHT,
                width: TOWER_WIDTH,
                height: TOWER_HEIGHT,
                team: p.team,
                health: 100,
                maxHealth: 100,
                range: TOWER_RANGE,
                damage: TOWER_DAMAGE,
                fireRate: TOWER_FIRE_RATE,
                lastFireTime: 0
              });
              p.gold -= TOWER_COST;
              keys.current.delete(interactKey); // Prevent multi-build
            }
          }
        });

        // Check puzzles
        state.puzzles.forEach(pz => {
          if (pz.active && pz.team === p.team) {
            const dist = Math.hypot(p.x + p.width/2 - (pz.x + pz.width/2), p.y + p.height/2 - (pz.y + pz.height/2));
            if (dist < 60) {
              startPuzzle(p.team, pz);
              keys.current.delete(interactKey);
            }
          }
        });
      }
    });

    // 2. Update Bases & Spawn Minions
    state.bases.forEach(base => {
      base.spawnTimer += dt;
      if (base.spawnTimer >= SPAWN_INTERVAL) {
        base.spawnTimer = 0;
        const player = state.players.find(p => p.team === base.team);
        const powerUpMult = player ? player.powerUpLevel : 1;
        
        state.minions.push({
          id: Math.random().toString(),
          x: base.team === 'left' ? base.x + base.width : base.x - MINION_WIDTH,
          y: CANVAS_HEIGHT - 40 - MINION_HEIGHT,
          width: MINION_WIDTH,
          height: MINION_HEIGHT,
          team: base.team,
          health: MINION_HEALTH * powerUpMult,
          maxHealth: MINION_HEALTH * powerUpMult,
          speed: base.team === 'left' ? MINION_SPEED : -MINION_SPEED,
          damage: MINION_DAMAGE * powerUpMult,
          type: 'basic'
        });
      }
    });

    // 3. Update Minions
    state.minions.forEach((m) => {
      let isBlocked = false;
      let targetEnemy: Minion | null = null;

      // Check collision with enemy minions
      state.minions.forEach((other) => {
        if (m.team !== other.team) {
          const dist = Math.abs(m.x - other.x);
          if (dist < MINION_WIDTH) {
            isBlocked = true;
            targetEnemy = other;
          }
        }
      });

      // Check collision with enemy base
      const enemyBase = state.bases.find(b => b.team !== m.team);
      if (enemyBase && !isBlocked) {
        const distToBase = m.team === 'left' 
          ? enemyBase.x - (m.x + m.width)
          : m.x - (enemyBase.x + enemyBase.width);
        
        if (Math.abs(distToBase) < 5) {
          isBlocked = true;
        }
      }

      if (!isBlocked) {
        m.x += m.speed;
      } else {
        // Combat logic
        if (targetEnemy) {
          (targetEnemy as Minion).health -= m.damage / 60;
        } else if (enemyBase) {
          enemyBase.health -= m.damage / 60;
          m.health -= 0.5; // Minions take some damage while attacking base
        }
      }

      // Check win condition
      if (enemyBase && enemyBase.health <= 0) {
        state.winner = m.team;
        setWinner(m.team);
      }
    });

    // Remove dead minions
    state.minions = state.minions.filter(m => {
      if (m.health <= 0) {
        const killerTeam = m.team === 'left' ? 'right' : 'left';
        const player = state.players.find(p => p.team === killerTeam);
        if (player) player.gold += GOLD_PER_KILL;
        return false;
      }
      return true;
    });

    // 4. Update Towers
    state.towers.forEach(t => {
      t.lastFireTime += dt;
      if (t.lastFireTime >= t.fireRate) {
        // Find target
        const target = state.minions.find(m => m.team !== t.team && Math.abs(m.x - t.x) < t.range);
        if (target) {
          target.health -= t.damage;
          t.lastFireTime = 0;
          // Draw projectile logic handled in render
        }
      }
    });

    // 5. Passive Gold
    state.players.forEach(p => {
      p.gold += (GOLD_PASSIVE_RATE * dt) / 1000;
    });
  };

  const render = (ctx: CanvasRenderingContext2D) => {
    const state = stateRef.current;
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const drawWarrior = (x: number, y: number, width: number, height: number, team: Team) => {
      const color = team === 'left' ? '#6366f1' : '#f43f5e';
      const accent = team === 'left' ? '#4338ca' : '#be123c';
      const pSize = width / 5;

      // Helmet
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + pSize, y, pSize * 3, pSize * 2);
      // Face
      ctx.fillStyle = '#ffdbac';
      ctx.fillRect(x + pSize * 2, y + pSize, pSize, pSize);
      // Body
      ctx.fillStyle = color;
      ctx.fillRect(x + pSize, y + pSize * 2, pSize * 3, pSize * 4);
      // Shield/Sword
      ctx.fillStyle = accent;
      if (team === 'left') {
        ctx.fillRect(x + pSize * 4, y + pSize * 2, pSize, pSize * 3); // Sword
      } else {
        ctx.fillRect(x, y + pSize * 2, pSize, pSize * 3); // Shield
      }
      // Legs
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + pSize, y + pSize * 6, pSize, pSize * 2);
      ctx.fillRect(x + pSize * 3, y + pSize * 6, pSize, pSize * 2);
    };

    const drawKing = (x: number, y: number, width: number, height: number, team: Team) => {
      const color = team === 'left' ? '#4f46e5' : '#e11d48';
      const pSize = width / 8;

      // Crown
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x + pSize * 2, y, pSize * 4, pSize);
      ctx.fillRect(x + pSize * 2, y - pSize, pSize, pSize);
      ctx.fillRect(x + pSize * 5, y - pSize, pSize, pSize);
      
      // Face
      ctx.fillStyle = '#ffdbac';
      ctx.fillRect(x + pSize * 2, y + pSize, pSize * 4, pSize * 3);
      // Eyes
      ctx.fillStyle = 'black';
      ctx.fillRect(x + pSize * 3, y + pSize * 2, pSize, pSize);
      ctx.fillRect(x + pSize * 5, y + pSize * 2, pSize, pSize);

      // Robe
      ctx.fillStyle = color;
      ctx.fillRect(x + pSize, y + pSize * 4, pSize * 6, pSize * 6);
      // Cape/Trim
      ctx.fillStyle = 'white';
      ctx.fillRect(x + pSize, y + pSize * 4, pSize, pSize * 6);
      ctx.fillRect(x + pSize * 6, y + pSize * 4, pSize, pSize * 6);
      
      // Legs
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + pSize * 2, y + pSize * 10, pSize * 1.5, pSize * 2);
      ctx.fillRect(x + pSize * 4.5, y + pSize * 10, pSize * 1.5, pSize * 2);
    };

    // Background
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Platforms
    ctx.fillStyle = '#333';
    platforms.forEach(p => ctx.fillRect(p.x, p.y, p.width, p.height));

    // Tower Slots
    towerSlots.forEach(slot => {
      ctx.strokeStyle = '#555';
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(slot.x, slot.y - TOWER_HEIGHT, TOWER_WIDTH, TOWER_HEIGHT);
      ctx.setLineDash([]);
      ctx.fillStyle = '#444';
      ctx.font = '10px Arial';
      ctx.fillText('BUILD (E/ENT)', slot.x - 10, slot.y - TOWER_HEIGHT - 5);
    });

    // Puzzles
    state.puzzles.forEach(pz => {
      if (pz.active) {
        ctx.fillStyle = pz.team === 'left' ? '#4f46e5' : '#e11d48';
        ctx.globalAlpha = 0.6;
        ctx.fillRect(pz.x, pz.y, pz.width, pz.height);
        ctx.globalAlpha = 1.0;
        ctx.fillStyle = 'white';
        ctx.font = '12px Arial';
        ctx.fillText('PUZZLE', pz.x + 15, pz.y + 45);
      }
    });

    // Bases
    state.bases.forEach(b => {
      ctx.fillStyle = b.team === 'left' ? '#4338ca' : '#be123c';
      ctx.fillRect(b.x, b.y, b.width, b.height);
      // Health bar
      ctx.fillStyle = '#555';
      ctx.fillRect(b.x, b.y - 20, b.width, 10);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(b.x, b.y - 20, b.width * (b.health / b.maxHealth), 10);
    });

    // Minions
    state.minions.forEach(m => {
      drawWarrior(m.x, m.y, m.width, m.height, m.team);
      // Health bar
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(m.x, m.y - 5, m.width * (m.health / m.maxHealth), 3);
    });

    // Towers
    state.towers.forEach(t => {
      ctx.fillStyle = t.team === 'left' ? '#818cf8' : '#fb7185';
      ctx.fillRect(t.x, t.y, t.width, t.height);
      // Range indicator (subtle)
      ctx.strokeStyle = t.team === 'left' ? 'rgba(129, 140, 248, 0.1)' : 'rgba(251, 113, 133, 0.1)';
      ctx.beginPath();
      ctx.arc(t.x + t.width/2, t.y + t.height/2, t.range, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Players
    state.players.forEach((p, i) => {
      drawKing(p.x, p.y, p.width, p.height, p.team);
      // Player indicator
      ctx.fillStyle = 'white';
      ctx.font = 'bold 14px Arial';
      ctx.fillText(i === 0 ? 'P1' : 'P2', p.x + 10, p.y - 10);
    });

    // Projectiles (simple lines for firing towers)
    state.towers.forEach(t => {
      if (t.lastFireTime < 100) { // Show flash for 100ms
        const target = state.minions.find(m => m.team !== t.team && Math.abs(m.x - t.x) < t.range);
        if (target) {
          ctx.strokeStyle = 'yellow';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(t.x + t.width/2, t.y + t.height/2);
          ctx.lineTo(target.x + target.width/2, target.y + target.height/2);
          ctx.stroke();
          ctx.lineWidth = 1;
        }
      }
    });
  };

  const startPuzzle = (team: Team, pz: PuzzleArea) => {
    const a = Math.floor(Math.random() * 10) + 5;
    const b = Math.floor(Math.random() * 10) + 5;
    const question = `${a} + ${b} = ?`;
    const answer = (a + b).toString();

    setCurrentPuzzle({ question, answer });
    setShowPuzzle({ team, type: pz.type });
    stateRef.current.isPaused = true;
  };

  const handlePuzzleSubmit = () => {
    if (puzzleAnswer === currentPuzzle?.answer) {
      const team = showPuzzle?.team;
      if (team) {
        setShowPuzzle(null);
        setShowPowerUpChoice({ team });
        return;
      }
    }
    closePuzzle();
  };

  const applyPowerUp = (choice: 'health' | 'damage' | 'gold') => {
    const team = showPowerUpChoice?.team;
    if (team) {
      const player = stateRef.current.players.find(p => p.team === team);
      if (player) {
        if (choice === 'health') player.powerUpLevel += 0.3;
        if (choice === 'damage') player.powerUpLevel += 0.3;
        if (choice === 'gold') player.gold += 150;
      }
      // Deactivate puzzle temporarily
      const pz = stateRef.current.puzzles.find(p => p.team === team);
      if (pz) {
        pz.active = false;
        setTimeout(() => {
          pz.active = true;
        }, PUZZLE_COOLDOWN);
      }
    }
    closePuzzle();
  };

  const closePuzzle = () => {
    setShowPuzzle(null);
    setShowPowerUpChoice(null);
    setPuzzleAnswer('');
    setCurrentPuzzle(null);
    stateRef.current.isPaused = false;
  };

  const resetGame = () => {
    stateRef.current = {
      players: [
        { id: 'p1', x: 150, y: 400, width: PLAYER_WIDTH, height: PLAYER_HEIGHT, team: 'left', health: 100, maxHealth: 100, vx: 0, vy: 0, isGrounded: false, gold: 100, powerUpLevel: 1, lastAttackTime: 0 },
        { id: 'p2', x: 1000, y: 400, width: PLAYER_WIDTH, height: PLAYER_HEIGHT, team: 'right', health: 100, maxHealth: 100, vx: 0, vy: 0, isGrounded: false, gold: 100, powerUpLevel: 1, lastAttackTime: 0 }
      ],
      minions: [],
      towers: [],
      bases: [
        { id: 'b1', x: 0, y: CANVAS_HEIGHT - BASE_HEIGHT, width: BASE_WIDTH, height: BASE_HEIGHT, team: 'left', health: BASE_HEALTH, maxHealth: BASE_HEALTH, spawnTimer: 0 },
        { id: 'b2', x: CANVAS_WIDTH - BASE_WIDTH, y: CANVAS_HEIGHT - BASE_HEIGHT, width: BASE_WIDTH, height: BASE_HEIGHT, team: 'right', health: BASE_HEALTH, maxHealth: BASE_HEALTH, spawnTimer: 0 }
      ],
      puzzles: [
        { id: 'pz1', x: 300, y: 300, width: PUZZLE_WIDTH, height: PUZZLE_HEIGHT, active: true, type: 'math', team: 'left' },
        { id: 'pz2', x: 820, y: 300, width: PUZZLE_WIDTH, height: PUZZLE_HEIGHT, active: true, type: 'math', team: 'right' }
      ],
      gold: { left: 100, right: 100 },
      winner: null,
      isPaused: false
    };
    setWinner(null);
    setGameState({ ...stateRef.current });
  };

  return (
    <div className="relative w-full h-screen bg-neutral-950 flex flex-col items-center justify-center overflow-hidden font-sans text-white">
      {/* Header UI */}
      <div className="absolute top-0 left-0 w-full p-6 flex justify-between items-start pointer-events-none z-10">
        {/* Left Player Stats */}
        <div className="flex flex-col gap-2 bg-black/40 backdrop-blur-md p-4 rounded-2xl border border-indigo-500/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-lg font-bold">P1</div>
            <div>
              <div className="text-xs uppercase tracking-widest text-indigo-300 font-semibold">Left Kingdom</div>
              <div className="flex items-center gap-4 mt-1">
                <div className="flex items-center gap-1.5 text-amber-400">
                  <Coins size={16} />
                  <span className="font-mono font-bold">{Math.floor(gameState?.players[0].gold || 0)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-indigo-400">
                  <Zap size={16} />
                  <span className="font-mono font-bold">x{gameState?.players[0].powerUpLevel.toFixed(1)}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden mt-2">
            <div 
              className="h-full bg-indigo-500 transition-all duration-300" 
              style={{ width: `${((gameState?.bases[0].health || 0) / BASE_HEALTH) * 100}%` }}
            />
          </div>
        </div>

        {/* Center Info */}
        <div className="flex flex-col items-center gap-2">
          <div className="px-4 py-1 bg-white/10 backdrop-blur-sm rounded-full border border-white/10 text-[10px] uppercase tracking-[0.2em] font-bold text-neutral-400">
            Versus Mode
          </div>
          <div className="text-4xl font-black tracking-tighter italic text-white drop-shadow-2xl">
            TOWER <span className="text-indigo-500">STORM</span>
          </div>
        </div>

        {/* Right Player Stats */}
        <div className="flex flex-col gap-2 bg-black/40 backdrop-blur-md p-4 rounded-2xl border border-rose-500/30 items-end">
          <div className="flex items-center gap-3 flex-row-reverse">
            <div className="w-10 h-10 rounded-full bg-rose-600 flex items-center justify-center text-lg font-bold">P2</div>
            <div className="text-right">
              <div className="text-xs uppercase tracking-widest text-rose-300 font-semibold">Right Empire</div>
              <div className="flex items-center gap-4 mt-1 justify-end">
                <div className="flex items-center gap-1.5 text-rose-400">
                  <Zap size={16} />
                  <span className="font-mono font-bold">x{gameState?.players[1].powerUpLevel.toFixed(1)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-amber-400">
                  <Coins size={16} />
                  <span className="font-mono font-bold">{Math.floor(gameState?.players[1].gold || 0)}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden mt-2">
            <div 
              className="h-full bg-rose-500 transition-all duration-300 ml-auto" 
              style={{ width: `${((gameState?.bases[1].health || 0) / BASE_HEALTH) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Game Canvas */}
      <div className="relative rounded-3xl overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.5)] border-4 border-white/5">
        <canvas 
          ref={canvasRef} 
          width={CANVAS_WIDTH} 
          height={CANVAS_HEIGHT}
          className="block"
        />
        
        {/* Controls Overlay (Bottom) */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-8 px-6 py-3 bg-black/60 backdrop-blur-xl rounded-2xl border border-white/10 text-[10px] uppercase tracking-widest font-bold text-neutral-400">
          <div className="flex items-center gap-4">
            <span className="text-indigo-400">P1: WASD + SPACE</span>
            <div className="w-px h-4 bg-white/10" />
            <span className="text-rose-400">P2: ARROWS + ENTER</span>
          </div>
        </div>
      </div>

      {/* Puzzle Modal */}
      {showPuzzle && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className={`w-96 p-8 rounded-3xl border-2 ${showPuzzle.team === 'left' ? 'border-indigo-500 bg-indigo-950/50' : 'border-rose-500 bg-rose-950/50'} shadow-2xl`}>
            <div className="flex items-center gap-3 mb-6">
              <Zap className="text-amber-400 animate-pulse" />
              <h2 className="text-2xl font-black italic tracking-tight uppercase">Power Up Puzzle</h2>
            </div>
            <p className="text-neutral-300 mb-8 text-sm leading-relaxed">
              Solve this to strengthen your minions and gain gold!
            </p>
            <div className="bg-black/40 rounded-2xl p-8 mb-8 text-center border border-white/5">
              <div className="text-4xl font-mono font-bold tracking-widest">{currentPuzzle?.question}</div>
            </div>
            <input 
              autoFocus
              type="text" 
              value={puzzleAnswer}
              onChange={(e) => setPuzzleAnswer(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handlePuzzleSubmit()}
              className="w-full bg-black/40 border-2 border-white/10 rounded-xl p-4 text-center text-2xl font-mono mb-6 focus:outline-none focus:border-white/30 transition-colors"
              placeholder="?"
            />
            <button 
              onClick={handlePuzzleSubmit}
              className={`w-full py-4 rounded-xl font-black uppercase tracking-widest transition-all hover:scale-[1.02] active:scale-[0.98] ${showPuzzle.team === 'left' ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-rose-600 hover:bg-rose-500'}`}
            >
              Submit Answer
            </button>
          </div>
        </div>
      )}

      {/* Power Up Choice Modal */}
      {showPowerUpChoice && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className={`w-[450px] p-8 rounded-3xl border-2 ${showPowerUpChoice.team === 'left' ? 'border-indigo-500 bg-indigo-950/50' : 'border-rose-500 bg-rose-950/50'} shadow-2xl`}>
            <div className="flex items-center gap-3 mb-6">
              <Zap className="text-amber-400 animate-pulse" />
              <h2 className="text-2xl font-black italic tracking-tight uppercase">Choose Your Reward</h2>
            </div>
            <div className="grid grid-cols-1 gap-4">
              <button 
                onClick={() => applyPowerUp('health')}
                className="group flex items-center justify-between p-4 bg-black/40 border border-white/10 rounded-2xl hover:bg-white/10 transition-all text-left"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                    <Shield size={24} />
                  </div>
                  <div>
                    <div className="font-bold text-white">Reinforced Armor</div>
                    <div className="text-xs text-neutral-400">Minion Health +30%</div>
                  </div>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity text-xs font-bold text-emerald-400 uppercase tracking-widest">Select</div>
              </button>
              
              <button 
                onClick={() => applyPowerUp('damage')}
                className="group flex items-center justify-between p-4 bg-black/40 border border-white/10 rounded-2xl hover:bg-white/10 transition-all text-left"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                    <Sword size={24} />
                  </div>
                  <div>
                    <div className="font-bold text-white">Sharpened Blades</div>
                    <div className="text-xs text-neutral-400">Minion Damage +30%</div>
                  </div>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity text-xs font-bold text-indigo-400 uppercase tracking-widest">Select</div>
              </button>

              <button 
                onClick={() => applyPowerUp('gold')}
                className="group flex items-center justify-between p-4 bg-black/40 border border-white/10 rounded-2xl hover:bg-white/10 transition-all text-left"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400">
                    <Coins size={24} />
                  </div>
                  <div>
                    <div className="font-bold text-white">Mercenary Pay</div>
                    <div className="text-xs text-neutral-400">Instant +150 Gold</div>
                  </div>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity text-xs font-bold text-amber-400 uppercase tracking-widest">Select</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Win Modal */}
      {winner && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md animate-in zoom-in duration-500">
          <div className="flex flex-col items-center text-center max-w-lg px-8">
            <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-8 shadow-[0_0_50px_rgba(0,0,0,0.5)] ${winner === 'left' ? 'bg-indigo-600 text-indigo-200' : 'bg-rose-600 text-rose-200'}`}>
              <Trophy size={48} />
            </div>
            <h1 className="text-6xl font-black italic tracking-tighter mb-4 uppercase">
              {winner === 'left' ? 'Kingdom' : 'Empire'} <span className={winner === 'left' ? 'text-indigo-500' : 'text-rose-500'}>Victorious</span>
            </h1>
            <p className="text-neutral-400 text-lg mb-12 leading-relaxed">
              The enemy base has fallen. Your minions have secured total dominance over the realm.
            </p>
            <button 
              onClick={resetGame}
              className="group flex items-center gap-3 px-10 py-5 bg-white text-black rounded-full font-black uppercase tracking-widest hover:bg-neutral-200 transition-all hover:scale-105 active:scale-95"
            >
              <RefreshCw className="group-hover:rotate-180 transition-transform duration-500" />
              Play Again
            </button>
          </div>
        </div>
      )}

      {/* Visual Accents */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-indigo-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-rose-600/10 blur-[120px] rounded-full" />
      </div>
    </div>
  );
};

export default Game;
