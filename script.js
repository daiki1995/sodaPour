class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;

        this.lastTime = 0;
        this.isPlaying = false;

        // Resize handling
        window.addEventListener('resize', () => this.resize());
        this.resize();

        // Game Objects
        this.glass = new Glass(this);
        this.bottle = new Bottle(this);
        this.particles = []; // For bubbles/droplets

        // Input Handling
        this.setupInputs();

        // UI references - Check existence first to avoid null errors
        this.startScreen = document.getElementById('start-screen');
        this.gameOverScreen = document.getElementById('game-over-screen');
        this.hud = document.getElementById('hud');
        this.startBtn = document.getElementById('start-btn');
        this.restartBtn = document.getElementById('restart-btn');
        this.scoreVal = document.querySelector('#hud #score-val') || document.getElementById('score-val');
        this.timerVal = document.getElementById('timer-val');
        this.resultTitle = document.getElementById('result-title');
        this.finalScore = document.querySelector('#result-score');

        if (this.startBtn) this.startBtn.addEventListener('click', () => this.startGame());
        if (this.restartBtn) this.restartBtn.addEventListener('click', () => this.startGame());

        // Start Loop
        requestAnimationFrame(t => this.loop(t));
    }

    resize() {
        // Fix: Use client dimensions to match CSS layout, preventing distortion
        this.canvas.width = this.canvas.clientWidth;
        this.canvas.height = this.canvas.clientHeight;

        this.width = this.canvas.width;
        this.height = this.canvas.height;

        // Scale factor for consistent game size across devices
        // Base height 800px.
        this.scale = Math.min(this.width / 400, this.height / 800);
        // Ensure minimum scale
        if (this.scale < 0.6) this.scale = 0.6;

        if (this.glass) this.glass.resize(this.width, this.height, this.scale);
        if (this.bottle) this.bottle.resize(this.width, this.height, this.scale);
    }

    setupInputs() {
        // Touch and Mouse events for pouring
        const startPour = (e) => {
            if (e.target.tagName !== 'BUTTON') { // Prevent click through UI
                if (this.isPlaying) this.bottle.isPouring = true;
            }
        };
        const endPour = (e) => {
            this.bottle.isPouring = false;
        };

        this.canvas.addEventListener('mousedown', startPour);
        window.addEventListener('mouseup', endPour); // Window to catch release outside canvas
        this.canvas.addEventListener('touchstart', (e) => { startPour(e); }, { passive: false });
        window.addEventListener('touchend', endPour);
    }

    startGame() {
        this.isPlaying = true;
        this.timeLeft = 15.00; // 15 seconds limit
        this.glass.reset();
        this.bottle.reset();
        this.particles = [];

        this.startScreen.classList.add('hidden');
        this.startScreen.classList.remove('active');
        this.gameOverScreen.classList.add('hidden');
        this.gameOverScreen.classList.remove('active');
        if (this.hud) this.hud.classList.remove('hidden');

        this.updateScore(0);
        this.updateTimer();
    }

    gameOver(reason) {
        this.isPlaying = false;
        this.bottle.isPouring = false;

        this.gameOverScreen.classList.remove('hidden');
        this.gameOverScreen.classList.add('active');
        if (this.hud) this.hud.classList.add('hidden');

        const liquidPct = Math.floor(this.glass.liquidLevel * 100);

        if (reason === 'spill') {
            if (this.resultTitle) this.resultTitle.innerText = "Spilled!";
            if (this.resultTitle) this.resultTitle.style.color = "#ff4444";
            if (this.finalScore) this.finalScore.innerText = "Score: 0 (Foam Overflow)";
        } else if (reason === 'time') {
            if (this.resultTitle) this.resultTitle.innerText = "Time's Up!";
            if (this.resultTitle) this.resultTitle.style.color = "#ffffff";
            if (this.finalScore) this.finalScore.innerText = `Final Score: ${liquidPct}%`;
        } else if (reason === 'win') {
            if (this.resultTitle) this.resultTitle.innerText = "Success!";
            if (this.resultTitle) this.resultTitle.style.color = "#44ff44";
            if (this.finalScore) this.finalScore.innerText = `Clear! Level: ${liquidPct}%`;
        }
    }

    updateScore(val) {
        if (this.scoreVal) this.scoreVal.innerText = val;
    }

    updateTimer() {
        if (this.timerVal) this.timerVal.innerText = this.timeLeft.toFixed(2);
    }

    update(dt) {
        if (!this.isPlaying) return;

        // Timer Logic
        this.timeLeft -= dt / 1000;
        if (this.timeLeft <= 0) {
            this.timeLeft = 0;
            this.updateTimer();
            this.gameOver('time');
            return;
        }
        this.updateTimer();

        this.bottle.update(dt);
        this.glass.update(dt, this.bottle.flowRate);

        // Update particles
        // Simple logic: if flowing, add particles near glass top
        if (this.bottle.flowRate > 0 && Math.random() < this.bottle.flowRate) {
            // Add droplet
        }

        // Check game over
        // Game Over: Foam overflows ( > 1.0 )
        if (this.glass.foamLevel >= 1.0) {
            this.gameOver('spill');
            return;
        }

        // Win Condition: Liquid >= 0.85
        if (this.glass.liquidLevel >= 0.85) {
            this.gameOver('win');
            return;
        }

        this.updateScore(Math.floor(this.glass.liquidLevel * 100));
    }

    draw() {
        // Gradient BG
        const grad = this.ctx.createRadialGradient(this.width / 2, this.height / 2, 0, this.width / 2, this.height / 2, this.width);
        grad.addColorStop(0, '#2b2b36');
        grad.addColorStop(1, '#121212');
        this.ctx.fillStyle = grad;
        this.ctx.fillRect(0, 0, this.width, this.height);

        this.glass.draw(this.ctx);
        this.bottle.draw(this.ctx);
    }

    loop(timestamp) {
        const dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();

        requestAnimationFrame(t => this.loop(t));
    }
}

class Glass {
    constructor(game) {
        this.game = game;
        this.liquidLevel = 0; // 0.0 to 1.0
        this.foamLevel = 0;   // 0.0 to 1.0 (includes liquid)
        this.bubbles = [];
        this.scale = 1;
        this.resize(game.width, game.height, 1);
    }

    resize(w, h, scale) {
        this.scale = scale;
        this.x = w / 2;
        this.y = h * 0.85;
        this.baseWidth = 100 * scale;
        this.topWidth = 140 * scale;
        this.height = 300 * scale;
    }

    reset() {
        this.liquidLevel = 0;
        this.foamLevel = 0;
        this.bubbles = [];
    }

    update(dt, flowRate) {
        const liquidFillSpeed = 0.0005; // Increased from 0.0003 for faster filling
        const foamFillSpeed = 0.0011; // Reduced from 0.0012
        const foamDecay = 0.00015; // Increased from 0.0001 to help recovery

        if (flowRate > 0) {
            // Liquid rises
            this.liquidLevel += flowRate * liquidFillSpeed * dt;

            // Foam generation logic
            // Turbulence increases drastically with flowRate
            // flowRate 1.0 -> Massive foam. flowRate 0.2 -> Minimal foam.
            // Using a power curve.
            // Old: Math.pow(flowRate, 2.5) * 4.0;
            // New: Math.pow(flowRate, 3.0) * 3.5; -> Higher power makes low flow safer, lower multiplier reduces max foam
            let turbulence = Math.pow(flowRate, 3.0) * 3.5;

            // Allow "safe pour" at low angles
            if (flowRate < 0.3) turbulence = 0;

            this.foamLevel += (flowRate * 0.08 + turbulence) * foamFillSpeed * dt;

            // Add decorative bubbles
            if (Math.random() < flowRate) {
                this.bubbles.push({
                    x: (Math.random() - 0.5) * this.baseWidth,
                    y: this.liquidLevel * this.height, // Relative to bottom
                    r: (Math.random() * 3 + 1) * this.scale,
                    speed: (Math.random() * 0.1 + 0.05) * this.scale
                });
            }
        }

        // Foam auto-decay (turns into liquid? or just disappears? Realistically disappears)
        if (this.foamLevel > this.liquidLevel) {
            this.foamLevel -= foamDecay * dt;
        }

        // Update bubbles
        for (let b of this.bubbles) {
            b.y += b.speed * dt; // Rise up
        }
        // Remove bubbles at top of liquid
        this.bubbles = this.bubbles.filter(b => b.y < this.liquidLevel * this.height + 20 * this.scale); // Allow pop slightly above

        // Clamping
        if (this.foamLevel < this.liquidLevel) this.foamLevel = this.liquidLevel;
        if (this.liquidLevel > 1) this.liquidLevel = 1;
    }

    draw(ctx) {
        const h = this.height;
        const x = this.x;
        const y = this.y;

        // Define Glass Path
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x - this.baseWidth / 2, y); // Bottom Left
        ctx.lineTo(x + this.baseWidth / 2, y); // Bottom Right
        ctx.lineTo(x + this.topWidth / 2, y - h); // Top Right
        ctx.lineTo(x - this.topWidth / 2, y - h); // Top Left
        ctx.closePath();

        // Clip to glass shape
        ctx.clip();

        // 1. Draw Foam (Background of contents)
        // Foam is white/creamy at top, maybe fades down
        if (this.foamLevel > 0) {
            const foamH = this.foamLevel * h;
            ctx.fillStyle = '#f0f0f5';
            ctx.fillRect(x - this.topWidth, y - foamH, this.topWidth * 2, foamH);

            // Foam texture/noise (optional, simple circles for now)
            ctx.fillStyle = '#e6e6ee';
            for (let i = 0; i < 10; i++) {
                // Random noise detail could go here
            }
        }

        // 2. Draw Liquid
        if (this.liquidLevel > 0) {
            const liqH = this.liquidLevel * h;

            // Gradient for liquid (Cola style: Dark Brown -> Amber)
            const liqGrad = ctx.createLinearGradient(x, y - liqH, x, y);
            liqGrad.addColorStop(0, '#9e5a1a'); // Amber at top
            liqGrad.addColorStop(0.2, '#3e1e07'); // Dark brown body
            liqGrad.addColorStop(1, '#1a0b01'); // Almost black at bottom

            ctx.fillStyle = liqGrad;
            ctx.fillRect(x - this.topWidth, y - liqH, this.topWidth * 2, liqH);

            // Draw Bubbles
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.beginPath();
            for (let b of this.bubbles) {
                // Determine Width at this height
                // Not perfectly accurate but good enough for visuals inside clip
                ctx.moveTo(x + b.x, y - b.y);
                ctx.arc(x + b.x, y - b.y, b.r, 0, Math.PI * 2);
            }
            ctx.fill();
        }

        // Draw Clear Line (Red) at 85%
        ctx.strokeStyle = '#FF4444';
        ctx.lineWidth = 2 * this.scale;
        ctx.setLineDash([5 * this.scale, 5 * this.scale]);
        ctx.beginPath();
        const clearH = h * 0.85;
        ctx.moveTo(x - this.topWidth, y - clearH);
        ctx.lineTo(x + this.topWidth, y - clearH);
        ctx.stroke();
        ctx.setLineDash([]); // Reset dash

        ctx.restore(); // Remove clip

        // Draw Glass Outline / Highlights
        ctx.shadowColor = 'rgba(255, 255, 255, 0.2)';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 2 * this.scale;
        ctx.beginPath();
        ctx.moveTo(x - this.baseWidth / 2, y);
        ctx.lineTo(x + this.baseWidth / 2, y);
        ctx.lineTo(x + this.topWidth / 2, y - h);
        // ctx.lineTo(x - this.topWidth/2, y - h); // Don't draw top line (open glass)
        ctx.moveTo(x - this.baseWidth / 2, y);
        ctx.lineTo(x - this.topWidth / 2, y - h);
        ctx.stroke();

        // Glass Highlights (reflections)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 10 * this.scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - this.baseWidth / 2 + 10 * this.scale, y - 20 * this.scale);
        ctx.lineTo(x - this.topWidth / 2 + 10 * this.scale, y - h + 30 * this.scale);
        ctx.stroke();
    }
}

class Bottle {
    constructor(game) {
        this.game = game;
        this.angle = 0;
        this.targetAngle = 0;
        this.isPouring = false;
        this.flowRate = 0;
        this.scale = 1;
        this.resize(game.width, game.height, 1);

        // Simple bottle sprite gen (could be image)
    }

    resize(w, h, scale) {
        this.scale = scale;
        this.x = w / 2 - 120 * scale; // Move to Left
        this.y = h * 0.4;
    }

    reset() {
        this.angle = 0;
        this.targetAngle = 0;
        this.flowRate = 0;
    }

    update(dt) {
        if (this.isPouring) {
            // Bottle on Left. Glass in Center.
            // Bottle needs to tilt CW (Neck moves Right).
            // CW rotation is positive angle in Canvas.
            this.targetAngle = 130;
        } else {
            this.targetAngle = 0;
        }

        // Smooth rotation
        const lerp = (start, end, amt) => (1 - amt) * start + amt * end;
        this.angle = lerp(this.angle, this.targetAngle, 0.08);

        // Flow calc
        // Angle is increasing 0 -> 130.
        if (Math.abs(this.angle) > 80) {
            this.flowRate = (Math.abs(this.angle) - 80) / 50;
            if (this.flowRate > 1) this.flowRate = 1;
        } else {
            this.flowRate = 0;
        }
    }

    draw(ctx) {
        const s = this.scale;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle * Math.PI / 180);

        // Shadow
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 20;

        // Bottle Body (Green plastic look)
        const grad = ctx.createLinearGradient(-30 * s, 0, 30 * s, 0);
        grad.addColorStop(0, '#1a3b10');
        grad.addColorStop(0.5, '#2e6b19');
        grad.addColorStop(1, '#1a3b10');

        ctx.fillStyle = grad;
        ctx.beginPath();
        // Label area
        ctx.roundRect(-30 * s, -100 * s, 60 * s, 160 * s, 10 * s);
        ctx.fill();

        // Neck
        ctx.fillStyle = '#235015';
        ctx.beginPath();
        ctx.moveTo(-30 * s, -100 * s);
        ctx.quadraticCurveTo(-15 * s, -130 * s, -10 * s, -150 * s);
        ctx.lineTo(10 * s, -150 * s);
        ctx.quadraticCurveTo(15 * s, -130 * s, 30 * s, -100 * s);
        ctx.fill();

        // Cap
        ctx.fillStyle = '#cc0000';
        ctx.fillRect(-12 * s, -155 * s, 24 * s, 10 * s);

        // Label (Red)
        ctx.fillStyle = '#b30000';
        ctx.fillRect(-31 * s, -60 * s, 62 * s, 50 * s);
        ctx.fillStyle = 'white';
        // Mock text
        ctx.fillRect(-20 * s, -45 * s, 40 * s, 5 * s);
        ctx.fillRect(-20 * s, -35 * s, 30 * s, 3 * s);

        // Pouring Stream
        if (this.flowRate > 0.05) {
            // We need to draw the stream in World Space usually, but here loop is strictly separate?
            // Actually, drawing stream attached to bottle mouth is fine.
            // Stream is affected by gravity, so it should curve down if bottle is tilted?
            // For simple 2D, just a rect coming out of mouth rotated back?

            // Let's do a simple stream coming out of the cap
            ctx.fillStyle = 'rgba(62, 30, 7, 0.8)';
            const width = this.flowRate * 15 * s;

            // The stream needs to fall DOWN, regardless of bottle angle.
            // Since we are inside specific rotation context, we must counter-rotate for gravity
            ctx.save();
            ctx.translate(0, -155 * s);
            ctx.rotate(-this.angle * Math.PI / 180); // Counter rotate to align with world Down

            // Draw flow
            // Start point is slightly offset by angle?
            // Simplified: Just draw down
            ctx.beginPath();
            ctx.moveTo(-width / 2, 0);
            ctx.lineTo(width / 2, 0);
            ctx.lineTo(width, 400 * s + 400); // Long stream
            ctx.lineTo(-width, 400 * s + 400);
            ctx.fill();

            // Bubbles in stream
            /*
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            for(let i=0; i<3; i++) {
                ctx.beginPath();
                ctx.arc(0, Math.random()*200, Math.random()*width/2, 0, Math.PI*2);
                ctx.fill();
            }
            */
            ctx.restore();
        }

        ctx.restore();
    }
}

window.onload = () => {
    new Game();
};
