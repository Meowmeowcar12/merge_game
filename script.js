const Engine = Matter.Engine,
      Render = Matter.Render,
      Runner = Matter.Runner,
      Bodies = Matter.Bodies,
      Composite = Matter.Composite,
      Events = Matter.Events;

// Progression
const ANIMALS = [
    { name: 'Ant', emoji: '🐜', size: 10, color: '#ffb7b2' },
    { name: 'Caterpillar', emoji: '🐛', size: 16, color: '#ffdac1' },
    { name: 'Mouse', emoji: '🐁', size: 23, color: '#e2f0cb' },
    { name: 'Frog', emoji: '🐸', size: 33, color: '#b5ead7' },
    { name: 'Snake', emoji: '🐍', size: 43, color: '#c7ceea' },
    { name: 'Eagle', emoji: '🦅', size: 56, color: '#f0e6ef' },
    { name: 'Fox', emoji: '🦊', size: 70, color: '#ffd3b6' },
    { name: 'Wolf', emoji: '🐺', size: 86, color: '#d4a5a5' },
    { name: 'Bear', emoji: '🐻', size: 106, color: '#9d8189' },
    { name: 'Tiger', emoji: '🐯', size: 130, color: '#f4a261' },
    { name: 'Elephant', emoji: '🐘', size: 160, color: '#e9c46a' }
];

let engine;
let render;
let runner;
let score = 0;
let nextAnimalIndex = 0;
let mouseX = 200;
let isGameOver = false;

let width = 400;
let height = 550;
let animalScale = 1;

function init() {
    const container = document.getElementById('game-container');
    width = container.clientWidth;
    height = container.clientHeight;
    
    // Scale animals relative to a 400px base width, but don't let it get extremely large or small
    animalScale = Math.min(Math.max(width / 400, 0.5), 2.5);

    // Setup Matter.js
    engine = Engine.create();
    
    render = Render.create({
        element: document.getElementById('game-container'),
        engine: engine,
        options: {
            width,
            height,
            wireframes: false,
            background: 'transparent'
        }
    });

    createWalls();

    // Handle Collisions for Merging
    Events.on(engine, 'collisionStart', handleCollision);
    // Add check to see if an animal settles above the death line
    Events.on(engine, 'afterUpdate', checkGameOver);

    Render.run(render);
    runner = Runner.create();
    Runner.run(runner, engine);

    // Mouse interactions
    document.getElementById('game-container').addEventListener('mousemove', (e) => {
        if (isGameOver) return;
        const rect = render.canvas.getBoundingClientRect();
        mouseX = e.clientX - rect.left;
        
        // Clamp mouseX so we don't drop out of bounds
        const size = ANIMALS[nextAnimalIndex].size;
        if (mouseX < size + 20) mouseX = size + 20;
        if (mouseX > width - size - 20) mouseX = width - size - 20;
    });

    document.getElementById('game-container').addEventListener('mousedown', dropAnimal);
    document.getElementById('game-container').addEventListener('touchstart', (e) => {
        if(e.touches.length > 0) {
            const rect = render.canvas.getBoundingClientRect();
            mouseX = e.touches[0].clientX - rect.left;
            dropAnimal();
        }
    });
    
    document.getElementById('restart-btn').addEventListener('click', restartGame);
    
    // Custom render for emojis
    Events.on(render, 'afterRender', customRender);
    
    updateNextAnimal();
}

function createWalls() {
    const wallOptions = { 
        isStatic: true, 
        render: { fillStyle: '#81c784' },
        friction: 0.1
    };
    const ground = Bodies.rectangle(width / 2, height + 30, width + 100, 60, wallOptions);
    const leftWall = Bodies.rectangle(-10, height / 2, 20, height * 2, wallOptions);
    const rightWall = Bodies.rectangle(width + 10, height / 2, 20, height * 2, wallOptions);
    
    // Death line relative to animal scale so there's enough room
    const topMargin = 100 * animalScale;
    const deathLine = Bodies.rectangle(width / 2, topMargin, width, 4, { 
        isStatic: true, 
        isSensor: true, 
        label: 'deathLine',
        render: { fillStyle: 'rgba(255,0,0,0.5)' } 
    });

    Composite.add(engine.world, [ground, leftWall, rightWall, deathLine]);
}

function createAnimal(x, y, index) {
    if (index >= ANIMALS.length) return null;
    
    const animal = ANIMALS[index];
    const scaledSize = animal.size * animalScale;
    
    const body = Bodies.circle(x, y, scaledSize, {
        restitution: 0.3, // Bounciness
        friction: 0.5,
        frictionAir: 0.001,
        density: 0.001 * animal.size, // Heavier as they get bigger
        label: 'animal',
        animalIndex: index, // Custom property to track animal type
        render: {
            fillStyle: animal.color,
            lineWidth: 2,
            strokeStyle: 'rgba(0,0,0,0.1)'
        }
    });
    return body;
}

function updateNextAnimal() {
    // Generate an animal between 0 and 3 (Ant to Frog) to drop
    nextAnimalIndex = Math.floor(Math.random() * 4);
    document.getElementById('next-animal').textContent = ANIMALS[nextAnimalIndex].emoji;
}

let dropTimeout = false;
function dropAnimal() {
    if (isGameOver || dropTimeout) return;
    
    dropTimeout = true; // prevent spamming
    const animalBody = createAnimal(mouseX, 50, nextAnimalIndex);
    if(animalBody) {
        Composite.add(engine.world, animalBody);
    }
    
    updateNextAnimal();
    
    setTimeout(() => {
        dropTimeout = false;
    }, 700); // Wait 0.7 second before next drop allowed
}

function handleCollision(event) {
    const pairs = event.pairs;
    
    for (let i = 0; i < pairs.length; i++) {
        const bodyA = pairs[i].bodyA;
        const bodyB = pairs[i].bodyB;

        // Check merge
        if (bodyA.label === 'animal' && bodyB.label === 'animal') {
            if (bodyA.animalIndex === bodyB.animalIndex && !bodyA.isMerged && !bodyB.isMerged) {
                // Prevent multiple merges in same tick
                bodyA.isMerged = true;
                bodyB.isMerged = true;
                
                const newIndex = bodyA.animalIndex + 1;
                
                // Remove old bodies
                Composite.remove(engine.world, bodyA);
                Composite.remove(engine.world, bodyB);
                
                // Add score
                score += (newIndex * 10);
                document.getElementById('score').textContent = score;
                
                // Create new animal at midpoint
                const midX = (bodyA.position.x + bodyB.position.x) / 2;
                const midY = (bodyA.position.y + bodyB.position.y) / 2;
                
                if (newIndex < ANIMALS.length) {
                    const newAnimal = createAnimal(midX, midY, newIndex);
                    if(newAnimal) {
                        Composite.add(engine.world, newAnimal);
                    }
                } else {
                    // Maximum animal reached! Bonus score!
                    score += 1000;
                    document.getElementById('score').textContent = score;
                }
            }
        }
    }
}

function checkGameOver() {
    if (isGameOver) return;
    
    const bodies = Composite.allBodies(engine.world);
    for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i];
        if (body.label === 'animal') {
            // If an animal is very high up and barely moving, it's stacked past the top.
            const topMargin = 100 * animalScale;
            if (body.position.y < (topMargin + 20) && body.velocity.y > -0.1 && body.velocity.y < 0.1 && body.velocity.x > -0.1 && body.velocity.x < 0.1) {
                // We need to make sure it's not just the one we just dropped.
                // If it's been in the world for a bit and is stationary up here -> game over.
                if (body.position.y < (topMargin - 10)) { // Actually crossing the line
                   gameOver();
                   break;
                }
            }
        }
    }
}

function customRender() {
    const context = render.context;
    const bodies = Composite.allBodies(engine.world);

    for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i];
        if (body.label === 'animal') {
            const animal = ANIMALS[body.animalIndex];
            const scaledSize = animal.size * animalScale;
            
            // Draw Emoji
            context.translate(body.position.x, body.position.y);
            context.rotate(body.angle);
            context.font = `${scaledSize * 1.2}px Arial`;
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.fillText(animal.emoji, 0, 0);
            context.rotate(-body.angle);
            context.translate(-body.position.x, -body.position.y);
        }
    }
    
    // Draw preview line and next animal at mouse
    if (!isGameOver && !dropTimeout) {
        const animal = ANIMALS[nextAnimalIndex];
        const scaledSize = animal.size * animalScale;
        
        // Line
        context.beginPath();
        context.moveTo(mouseX, 50);
        context.lineTo(mouseX, height);
        context.setLineDash([5, 15]);
        context.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        context.lineWidth = 2;
        context.stroke();
        context.setLineDash([]);
        
        // Preview Emoji
        context.globalAlpha = 0.5;
        context.font = `${scaledSize * 1.2}px Arial`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(animal.emoji, mouseX, 50);
        context.globalAlpha = 1.0;
    }
}

function gameOver() {
    isGameOver = true;
    document.getElementById('final-score').textContent = score;
    document.getElementById('game-over-screen').classList.remove('hidden');
}

function restartGame() {
    // Clear world
    Composite.clear(engine.world);
    Engine.clear(engine);
    
    score = 0;
    document.getElementById('score').textContent = score;
    isGameOver = false;
    document.getElementById('game-over-screen').classList.add('hidden');
    
    createWalls();
    updateNextAnimal();
}

window.onload = init;
