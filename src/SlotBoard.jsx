import { useState, useEffect, useMemo } from 'react';
import { db } from './firebaseConfig';
import { ref, set, onValue } from 'firebase/database';
import './SlotBoard.css';

const shuffleArray = (array) => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

export default function SlotBoard() {
  const [userName, setUserName] = useState('');
  const [slots, setSlots] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [visualize, setVisualize] = useState(false);
  const [hasClaimed, setHasClaimed] = useState(false);
  const [flipped, setFlipped] = useState({});
  const [totalSlots, setTotalSlots] = useState(20);
  const [adminSlotsInput, setAdminSlotsInput] = useState('20');

  // Generate shuffled grid positions for the current slot count
  const shuffledNumbers = useMemo(() => {
    return shuffleArray(Array.from({ length: totalSlots }, (_, i) => i + 1));
  }, [totalSlots]);

  // Initialize particle canvas animation
  useEffect(() => {
    const canvas = document.getElementById('particle-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const particles = [];
    const particleCount = 50;

    class Particle {
      constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.vx = (Math.random() - 0.5) * 0.5;
        this.vy = (Math.random() - 0.5) * 0.5;
        this.radius = Math.random() * 1.5 + 0.5;
        this.opacity = Math.random() * 0.5 + 0.2;
        this.color = Math.random() > 0.5 ? '#00d9ff' : '#64ffff';
      }

      update() {
        this.x += this.vx;
        this.y += this.vy;

        if (this.x < 0) this.x = canvas.width;
        if (this.x > canvas.width) this.x = 0;
        if (this.y < 0) this.y = canvas.height;
        if (this.y > canvas.height) this.y = 0;
      }

      draw() {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.opacity;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = 0; i < particleCount; i++) {
      particles.push(new Particle());
    }

    let animationFrameId;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;

      particles.forEach((particle) => {
        particle.update();
        particle.draw();
      });

      // Draw connecting lines occasionally
      if (Math.random() > 0.95) {
        const p1 = particles[Math.floor(Math.random() * particles.length)];
        const p2 = particles[Math.floor(Math.random() * particles.length)];
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 100) {
          ctx.strokeStyle = '#00d9ff';
          ctx.globalAlpha = 0.1;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []);

  // Sync real-time data from Firebase
  useEffect(() => {
    const slotsRef = ref(db, 'slots');
    const unsubscribe = onValue(
      slotsRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setSlots(snapshot.val());
        } else {
          setSlots({});
        }
        setLoading(false);
      },
      (err) => {
        console.error('Firebase sync error:', err);
        setError('Failed to sync slots. Please refresh the page.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleClaimSlot = async (gridPosition) => {
    if (!userName.trim()) {
      setError('Please enter your name first');
      return;
    }

    if (hasClaimed) {
      setError('You have already claimed a number. One claim per person!');
      return;
    }

    const slotNumber = shuffledNumbers[gridPosition];

    if (slots[slotNumber]) {
      setError(`Number ${slotNumber} is already claimed!`);
      setFlipped((prev) => ({ ...prev, [gridPosition]: true }));
      setTimeout(() => {
        setFlipped((prev) => ({ ...prev, [gridPosition]: false }));
      }, 1000);
      return;
    }

    try {
      const slotRef = ref(db, `slots/${slotNumber}`);
      await set(slotRef, userName);
      setHasClaimed(true);
      setFlipped((prev) => ({ ...prev, [gridPosition]: true }));
      setError('');
    } catch (err) {
      console.error('Error claiming slot:', err);
      setError('Failed to claim slot. Please try again.');
    }
  };

  const handleResetBoard = async () => {
    const adminPassword = prompt('Admin password required:');
    if (adminPassword !== 'admin123') {
      setError('Invalid password');
      return;
    }

    try {
      const slotsRef = ref(db, 'slots');
      await set(slotsRef, {});
      setHasClaimed(false);
      setFlipped({});
      setError('');
      window.location.reload();
    } catch (err) {
      console.error('Error resetting board:', err);
      setError('Failed to reset board. Please try again.');
    }
  };

  const handleApplySlotCount = () => {
    const adminPassword = prompt('Admin password required:');
    if (adminPassword !== 'admin123') {
      setError('Invalid password');
      return;
    }

    const nextValue = parseInt(adminSlotsInput, 10);
    if (Number.isNaN(nextValue) || nextValue < 1 || nextValue > 200) {
      setError('Slot count must be a number between 1 and 200.');
      return;
    }

    setTotalSlots(nextValue);
    setHasClaimed(false);
    setFlipped({});
    setVisualize(false);
    setError('');
  };

  const takenSlots = Object.entries(slots)
    .map(([num, name]) => ({ number: parseInt(num, 10), name }))
    .filter(({ number }) => number >= 1 && number <= totalSlots)
    .sort((a, b) => a.number - b.number);

  const availableSlots = Math.max(totalSlots - takenSlots.length, 0);

  return (
    <div className="slot-board-wrapper">
      {/* Animated Background */}
      <div className="animated-bg">
        <canvas id="particle-canvas" className="particle-canvas"></canvas>
        <div className="animated-waves"></div>
      </div>

      {/* Main Container */}
      <div className="slot-board-container">
        {/* Glass Card */}
        <div className="glass-card">
          {/* Header */}
          <div className="header-section">
            <h1 className="title">Lucky Number Draw</h1>
            <p className="subtitle">Blind Draw • Hidden Selection</p>
          </div>

          {/* Name Input */}
          <div className="name-input-section">
            <label className="label">Your Name</label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value.slice(0, 30))}
              placeholder="Enter your name"
              maxLength={30}
              disabled={hasClaimed}
              className={`name-input ${hasClaimed ? 'disabled' : ''}`}
            />
            <p className="name-hint">
              {hasClaimed ? (
                <span className="claimed-text">✓ Your selection is locked!</span>
              ) : userName ? (
                <span className="welcome-text">✓ Ready to draw, {userName}!</span>
              ) : (
                'Enter your name to begin'
              )}
            </p>
          </div>

          {/* Stats Bar */}
          <div className="stats-bar">
            <div className="stat-item">
              <span className="stat-label">Available</span>
              <span className="stat-value">{availableSlots}</span>
            </div>
            <div className="stat-divider"></div>
            <div className="stat-item">
              <span className="stat-label">Claimed</span>
              <span className="stat-value">{takenSlots.length}</span>
            </div>
          </div>

          <div className="admin-controls">
            <div className="admin-input-group">
              <label className="admin-label" htmlFor="admin-slot-count">
                Total Slots
              </label>
              <input
                id="admin-slot-count"
                type="number"
                min="1"
                max="200"
                value={adminSlotsInput}
                onChange={(e) => setAdminSlotsInput(e.target.value)}
                className="admin-input"
              />
            </div>
            <button type="button" className="btn btn-secondary" onClick={handleApplySlotCount}>
              Apply Slots
            </button>
          </div>

          {/* Error Message */}
          {error && <div className="error-message">{error}</div>}

          {/* Content */}
          {loading ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Loading slots...</p>
            </div>
          ) : visualize ? (
            <div className="results-view">
              <h2 className="results-title">
                Live Results <span className="results-count">({takenSlots.length}/{totalSlots})</span>
              </h2>
              {takenSlots.length === 0 ? (
                <p className="no-results">No claims yet. Be the first!</p>
              ) : (
                <div className="results-grid">
                  {takenSlots.map(({ number, name }) => (
                    <div key={number} className="result-card">
                      <span className="result-number">#{number}</span>
                      <span className="result-name">{name}</span>
                    </div>
                  ))}
                </div>
              )}
              <button
                onClick={() => setVisualize(false)}
                className="btn btn-secondary"
              >
                Back to Grid
              </button>
            </div>
          ) : (
            <>
              {/* Grid */}
              <div className="slots-grid">
                {Array.from({ length: totalSlots }, (_, i) => i).map((gridPos) => {
                  const slotNumber = shuffledNumbers[gridPos];
                  const isClaimed = !!slots[slotNumber];
                  const isFlipped = flipped[gridPos];

                  return (
                    <div key={gridPos} className="card-wrapper">
                      <button
                        onClick={() => handleClaimSlot(gridPos)}
                        disabled={isClaimed || hasClaimed}
                        className={`card ${isFlipped || isClaimed ? 'flipped' : ''} ${
                          isClaimed ? 'claimed' : 'available'
                        }`}
                        title={
                          isClaimed
                            ? `Claimed by ${slots[slotNumber]}`
                            : 'Click to reveal'
                        }
                      >
                        <div className="card-inner">
                          <div className="card-front">
                            <div className="gift-icon">?</div>
                          </div>
                          <div className="card-back">
                            <span className="card-number">{slotNumber}</span>
                            {isClaimed && (
                              <span className="card-owner">{slots[slotNumber]}</span>
                            )}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="action-buttons">
                <button
                  onClick={() => setVisualize(true)}
                  className="btn btn-primary"
                  disabled={loading}
                >
                  Visualize Results
                </button>
                <button
                  onClick={handleResetBoard}
                  className="btn btn-secondary"
                  title="Admin only"
                >
                  ↻ Reset
                </button>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
}
