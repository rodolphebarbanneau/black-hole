// Import the mathematical model
import * as BlackHoleMath from './math-model.js';

// Main scene setup
let scene, camera, renderer, controls;
let blackHole, eventHorizon, spacetimeMesh, particleSystem, hawkingRadiationParticles;
let tunnelMesh; // Tunnel mesh
let universeAtEnd; // Terminal expansion state representation
let timeSlider; // Time evolution slider
let timeValue = 0; // Current time value (0-100)
let animationActive = true;
let showingHawkingRadiation = false;

// Make these variables globally accessible for the screenshot feature
window.scene = scene;
window.camera = camera;
window.renderer = renderer;

// Black hole physical parameters (scaled for visualization)
const BLACK_HOLE_MASS = 1e30; // 1 solar mass in kg (scaled)
const SCHWARZSCHILD_RADIUS = BlackHoleMath.calculateSchwarzschildRadius(BLACK_HOLE_MASS) * 1e-9; // Scaled for visualization

// Visualization constants
const EVENT_HORIZON_RADIUS = 5; // Visual radius in the scene
const SPACETIME_GRID_SIZE = 30; // Increased grid size
const TUNNEL_LENGTH = 40; // Length of the tunnel effect
const TUNNEL_SEGMENTS = 30; // Number of segments in the tunnel
const TUNNEL_END_SCALE = 10; // How much the tunnel expands at the end
const GRID_DENSITY = 40; // Higher resolution for the spacetime grid
const PARTICLE_COUNT = 1000; // Reduced number of particles
const HAWKING_RADIATION_PARTICLE_COUNT = 250; // Reduced number of radiation particles

// Initialize the scene
function init() {
    // Create scene
    scene = new THREE.Scene();

    // Create camera
    camera = new THREE.PerspectiveCamera(
        70,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.set(15, 10, 15);

    // Create renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    document.getElementById('canvas-container').appendChild(renderer.domElement);

    // Update global references
    window.scene = scene;
    window.camera = camera;
    window.renderer = renderer;

    // Add orbit controls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.minDistance = 10;
    controls.maxDistance = 80;

    // Add ambient light
    const ambientLight = new THREE.AmbientLight(0x333333);
    scene.add(ambientLight);

    // Add directional light
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 7.5);
    scene.add(directionalLight);

    // Add point light inside the tunnel
    const tunnelLight = new THREE.PointLight(0x6699ff, 2, 50);
    tunnelLight.position.set(0, -10, 0);
    scene.add(tunnelLight);

    // Create stars background
    createStars();

    // Create spacetime grid and tunnel as a single continuous mesh
    createCombinedSpacetimeAndTunnel();

    // Create the blue event horizon sphere
    createEventHorizon();

    // Create particles
    createParticles();
    createHawkingRadiation();

    // Initialize time slider
    setupTimeSlider();

    // Add window resize handler
    window.addEventListener('resize', onWindowResize);

    // Add UI event listeners
    document.getElementById('toggle-animation').addEventListener('click', toggleAnimation);
    document.getElementById('toggle-info').addEventListener('click', toggleInfoPanel);
    document.getElementById('close-info').addEventListener('click', closeInfoPanel);

    // Start animation loop
    animate();
}

// Setup time slider functionality
function setupTimeSlider() {
    timeSlider = document.getElementById('time-slider');
    const timeLabel = document.getElementById('time-label');

    // Update visualization when slider value changes
    timeSlider.addEventListener('input', function() {
        timeValue = parseInt(this.value);

        // Update label based on time value
        if (timeValue < 20) {
            timeLabel.textContent = 'Present';
        } else if (timeValue < 40) {
            timeLabel.textContent = 'Near Future';
        } else if (timeValue < 60) {
            timeLabel.textContent = 'Late Universe';
        } else if (timeValue < 80) {
            timeLabel.textContent = 'Pre-Rip';
        } else {
            timeLabel.textContent = 'Big Rip';
        }

        // Update visualization based on time value
        updateTimeEvolution();
    });
}

// Update all visualization elements based on the current time value
function updateTimeEvolution() {
    updateEventHorizonForTime();
    updateCombinedMeshForTime();
    updateTunnelRingsForTime();
}

// Update the spacetime mesh based on time value
function updateCombinedMeshForTime() {
    if (!spacetimeMesh) return;

    // Dispose of the old geometry
    spacetimeMesh.geometry.dispose();

    // Time-dependent factors
    const timeBasedFlattening = timeValue / 100; // 0 to 1 based on time slider

    // Update the surface funnel component
    const gridSize = SPACETIME_GRID_SIZE * 2;

    // Create a new geometry with time-evolved parameters
    const newGeometry = new THREE.ParametricBufferGeometry(
        (u, v, target) => {
            // Current event horizon expands with time
            const currentEventHorizon = EVENT_HORIZON_RADIUS * (1 + timeBasedFlattening * 2);

            // Map u,v parameters to a flattened disk with a funnel
            // Start from current event horizon radius and extend outward
            const r = currentEventHorizon + u * (gridSize / 2 - currentEventHorizon);
            const theta = v * Math.PI * 2;

            // Get 3D coordinates on disk
            const x = r * Math.cos(theta);
            const z = r * Math.sin(theta);

            // Create the continuous funnel shape that evolves with time
            let y = 0;
            const funnelRadius = currentEventHorizon * 3;

            if (r < funnelRadius) {
                // Inside the funnel region
                const normalizedR = (r - currentEventHorizon) / (funnelRadius - currentEventHorizon);

                // As time progresses, funnel gets shallower
                const funnelDepth = TUNNEL_LENGTH / 4 * (1 - timeBasedFlattening * 0.8);

                // Quadratic function with continuous derivatives
                const exponent = 2 - timeBasedFlattening;
                y = -funnelDepth * Math.pow(1 - normalizedR, Math.max(0.5, exponent));
            }

            target.set(x, y, z);
        },
        100, // Higher resolution for a smoother mesh
        100
    );

    // Apply the new geometry to the mesh
    spacetimeMesh.geometry = newGeometry;

    // Also update the inner cone
    updateInnerConeForTime(timeBasedFlattening);
}

// Update tunnel rings based on time value
function updateTunnelRingsForTime() {
    if (!tunnelMesh || !tunnelMesh.segments) return;

    // As time progresses toward Big Rip, the tunnel gets wider and shallower
    for (let i = 0; i < tunnelMesh.segments.length; i++) {
        const segment = tunnelMesh.segments[i];
        const t = segment.userData.t; // Position along tunnel (0 at top, 1 at bottom)

        // Get original properties
        const originalRadius = segment.userData.originalRadius;
        const originalY = segment.userData.originalY;

        // Time evolution factors
        const timeBasedFlattening = timeValue / 100; // 0 to 1 based on time slider

        // Radius increases more with time (especially at the entrance)
        const entranceEffect = 1 - Math.min(1, t * 2); // More effect at entrance (t=0)
        const radiusExpansion = 1 + timeBasedFlattening * 3 * entranceEffect;
        const newRadius = originalRadius * radiusExpansion;

        // Update radius
        segment.geometry.dispose();
        segment.geometry = new THREE.TorusGeometry(newRadius, 0.1, 8, 50);

        // Y position - tunnel gets shallower with time
        // Entrance (t=0) stays fixed, bottom (t=1) rises up
        const depthReduction = timeBasedFlattening * originalY * t * 0.9;
        segment.position.y = originalY + depthReduction;

        // Opacity decreases with time
        const timeFactor = Math.max(0, 1 - timeBasedFlattening * 0.7);
        tunnelMesh.materials[i].opacity = 0.4 * (1 - t * 0.8) * timeFactor;
    }
}

// Create stars for background
function createStars() {
    const starGeometry = new THREE.BufferGeometry();
    const starCount = 5000;
    const positions = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount * 3; i += 3) {
        positions[i] = (Math.random() - 0.5) * 2000;
        positions[i+1] = (Math.random() - 0.5) * 2000;
        positions[i+2] = (Math.random() - 0.5) * 2000;
    }

    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const starMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.7,
        transparent: true
    });

    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);
}

// Create a combined mesh for the spacetime grid and tunnel as a single continuous surface
function createCombinedSpacetimeAndTunnel() {
    // Create a custom grid with only squares
    const gridSize = SPACETIME_GRID_SIZE * 2;
    const gridDivisions = GRID_DENSITY;
    const gridStep = gridSize / gridDivisions;

    // Create grid lines manually to ensure consistent square pattern
    const gridGroup = new THREE.Group();

//    // Create lines along X axis
//    for (let i = 0; i <= gridDivisions; i++) {
//        const x = -gridSize / 2 + i * gridStep;
//        const lineGeometry = new THREE.BufferGeometry();
//        const positions = new Float32Array(2 * 3);
//
//        // Start and end points of the line
//        positions[0] = x;
//        positions[1] = 0;
//        positions[2] = -gridSize / 2;
//
//        positions[3] = x;
//        positions[4] = 0;
//        positions[5] = gridSize / 2;
//
//        lineGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
//        const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: 0x3399ff, transparent: true, opacity: 0.3 }));
//        gridGroup.add(line);
//    }
//
//    // Create lines along Z axis
//    for (let i = 0; i <= gridDivisions; i++) {
//        const z = -gridSize / 2 + i * gridStep;
//        const lineGeometry = new THREE.BufferGeometry();
//        const positions = new Float32Array(2 * 3);
//
//        // Start and end points of the line
//        positions[0] = -gridSize / 2;
//        positions[1] = 0;
//        positions[2] = z;
//
//        positions[3] = gridSize / 2;
//        positions[4] = 0;
//        positions[5] = z;
//
//        lineGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
//        const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: 0x3399ff, transparent: true, opacity: 0.3 }));
//        gridGroup.add(line);
//    }

    scene.add(gridGroup);

    // 1. Create the surface funnel (stops at event horizon)
    createSurfaceFunnel(gridSize);

    // 2. Create the inner expanding cone
    createInnerCone();

    // 3. Create tunnel rings to enhance the visual effect
//TODO:     createTunnelRings();
}

// Create the surface funnel part (from outer edge to event horizon)
function createSurfaceFunnel(gridSize) {
    // Create a parametric geometry for the surface funnel
    const surfaceGeometry = new THREE.ParametricBufferGeometry(
        (u, v, target) => {
            // Map u,v parameters to a flattened disk with a funnel
            // u (0 to 1) is the radial coordinate
            // v (0 to 1) is the angular coordinate

            // Convert to polar coordinates
            // Start from event horizon radius and extend outward
            const r = EVENT_HORIZON_RADIUS + u * (gridSize / 2 - EVENT_HORIZON_RADIUS);
            const theta = v * Math.PI * 2;

            // Get 3D coordinates on disk
            const x = r * Math.cos(theta);
            const z = r * Math.sin(theta);

            // Create the continuous funnel shape
            let y = 0;
            const funnelRadius = EVENT_HORIZON_RADIUS * 3;

            if (r < funnelRadius) {
                // Inside the funnel region
                const normalizedR = (r - EVENT_HORIZON_RADIUS) / (funnelRadius - EVENT_HORIZON_RADIUS);

                // Smooth funnel shape
                const funnelDepth = TUNNEL_LENGTH / 4;
                y = -funnelDepth * Math.pow(1 - normalizedR, 2);
            }

            target.set(x, y, z);
        },
        100, // Higher resolution for a smoother mesh
        100
    );

    const surfaceMaterial = new THREE.MeshBasicMaterial({
        color: 0x3399ff,
        wireframe: true,
        transparent: true,
        opacity: 0.3,
    });

    spacetimeMesh = new THREE.Mesh(surfaceGeometry, surfaceMaterial);
    scene.add(spacetimeMesh);
}

// Create the inner cone that expands like the tunnel rings
let innerConeMesh; // Add this variable to track the inner cone mesh

function createInnerCone() {
    // Create a custom geometry for the cone
    const coneGeometry = new THREE.ParametricBufferGeometry(
        (u, v, target) => {
            // u (0 to 1) is the height parameter (0 at surface, 1 at bottom)
            // v (0 to 1) is the angular coordinate

            const height = u * TUNNEL_LENGTH / 2;
            const theta = v * Math.PI * 2;

            // Calculate radius at this height following the same formula as tunnel rings
            // Radius increases as we go deeper (inverse cone)
            const t = u; // Same as height parameter
            const radius = EVENT_HORIZON_RADIUS * (1 + t * t * TUNNEL_END_SCALE);

            // Calculate position
            const x = radius * Math.cos(theta);
            const y = -height; // Starting at the origin and going down
            const z = radius * Math.sin(theta);

            target.set(x, y, z);
        },
        30, // Mesh resolution along height
        30  // Mesh resolution around circumference
    );

    const coneMaterial = new THREE.MeshBasicMaterial({
        color: 0x3399ff,
        wireframe: true,
        transparent: true,
        opacity: 0.3,
    });

    innerConeMesh = new THREE.Mesh(coneGeometry, coneMaterial);

    // Calculate the Y position at the event horizon in the funnel to match them
    // This is the depth of the funnel at the event horizon radius
    const funnelDepth = TUNNEL_LENGTH / 4;
    innerConeMesh.position.y = -funnelDepth; // Offset to start where the funnel ends

    scene.add(innerConeMesh);
}

// Update the inner cone based on time evolution
function updateInnerConeForTime(timeBasedFlattening) {
    if (!innerConeMesh) return;

    // Dispose of old geometry
    innerConeMesh.geometry.dispose();

    // Current event horizon radius based on time
    const currentEventHorizon = EVENT_HORIZON_RADIUS * (1 + timeBasedFlattening * 2);

    // Funnel depth at current time (gets shallower as time progresses)
    const funnelDepth = TUNNEL_LENGTH / 4 * (1 - timeBasedFlattening * 0.8);

    // Create updated geometry for the inner cone
    const newConeGeometry = new THREE.ParametricBufferGeometry(
        (u, v, target) => {
            const theta = v * Math.PI * 2;

            // The shape evolves with time:
            // - At timeValue = 0: Convex (inverse cone, widening as it goes down)
            // - At timeValue = 50: Cylindrical (same width all the way down)
            // - At timeValue = 75: Regular cone (narrowing as it goes down)
            // - At timeValue = 100: Flat disk

            // Adjust tunnel length based on time
            // Keep it very deep for the cylinder phase, then gradually reduce
            let tunnelLength;
            if (timeBasedFlattening < 0.5) {
                // In convex phase, keep full depth
                tunnelLength = TUNNEL_LENGTH;
            } else if (timeBasedFlattening < 0.75) {
                // In cylinder phase, keep it deep then start reducing
                const phaseTime = (timeBasedFlattening - 0.5) / 0.25;
                tunnelLength = TUNNEL_LENGTH * (1 - phaseTime * 0.3); // Start reducing by 30%
            } else {
                // In final phase, rapidly reduce depth
                const phaseTime = (timeBasedFlattening - 0.75) / 0.25;
                const startDepth = TUNNEL_LENGTH * 0.7; // Starting from 70% depth
                tunnelLength = startDepth * (1 - phaseTime * 0.9); // Reduce to 10% of starting depth
            }

            const height = u * tunnelLength;
            let radius;

            if (timeBasedFlattening < 0.5) {
                // Phase 1: Convex to Cylindrical (0% to 50% of time)
                // Normalize the time for this phase
                const phaseTime = timeBasedFlattening / 0.5;

                // At phaseTime = 0: Widening cone (convex)
                // At phaseTime = 1: Perfect cylinder
                const t = u; // Position along tunnel

                // Calculate convex expansion factor (reduces over time)
                const convexFactor = TUNNEL_END_SCALE * (1 - phaseTime);

                // Create a shape that transitions from convex to cylindrical
                radius = currentEventHorizon * (1 + t * t * convexFactor);

                // As time progresses, the base (bottom) shrinks toward becoming a cylinder
                if (t > 0.8) {
                    // Smooth adjustment at the very bottom
                    const bottomPart = (t - 0.8) / 0.2; // 0 to 1 for bottom 20%
                    const maxRadius = currentEventHorizon * (1 + t * t * convexFactor);
                    const targetRadius = currentEventHorizon * (1 + phaseTime * 0.2); // Gradually smaller

                    // Blend between computed radius and target cylinder size
                    radius = maxRadius - (maxRadius - targetRadius) * bottomPart * phaseTime;
                }

                // Make sure the very bottom center connects
                if (u > 0.98) {
                    const centeringFactor = (u - 0.98) / 0.02; // 0-1 for bottom 2%
                    const centerConnection = currentEventHorizon * 0.5; // Narrower at center
                    radius = radius * (1 - centeringFactor) + centerConnection * centeringFactor;
                }
            }
            else if (timeBasedFlattening < 0.75) {
                // Phase 2: Cylindrical to Concave Cone (50% to 75% of time)
                // Normalize the time for this phase
                const phaseTime = (timeBasedFlattening - 0.5) / 0.25;

                // Start with the cylinder radius
                const cylinderRadius = currentEventHorizon * 1.1; // Slightly wider than event horizon

                // Transition to a regular cone that narrows
                const narrowingFactor = phaseTime * 0.8; // How much it narrows

                // Create cone that narrows down (t=0 at top, t=1 at bottom)
                radius = cylinderRadius * (1 - u * narrowingFactor);

                // Make sure the very bottom point connects to center
                if (u > 0.9) {
                    const centeringFactor = (u - 0.9) / 0.1; // 0-1 for bottom 10%
                    // Target radius gets smaller as we progress through phase
                    const centerConnection = currentEventHorizon * 0.2 * (1 - phaseTime);
                    radius = radius * (1 - centeringFactor) + centerConnection * centeringFactor;
                }
            }
            else {
                // Phase 3: Concave Cone to Flat (75% to 100% of time)
                // Normalize the time for this phase
                const phaseTime = (timeBasedFlattening - 0.75) / 0.25;

                // Start with a narrow cone and flatten it
                const narrowConeRadius = currentEventHorizon * (1.1 - u * 0.8);
                const flatRadius = currentEventHorizon * (1 - u * phaseTime * 0.5);

                // As phaseTime goes from 0 to 1, height flattens to near zero
                const flatteningFactor = phaseTime * phaseTime; // Accelerating flattening

                // Blend between narrow cone and flat disk
                radius = narrowConeRadius * (1 - flatteningFactor) + flatRadius * flatteningFactor;

                // Make sure the center connects properly during flattening
                if (u > 0.9) {
                    const centeringFactor = (u - 0.9) / 0.1; // 0-1 for bottom 10%
                    // Center connection approaches event horizon radius as we flatten
                    const centerConnection = currentEventHorizon * phaseTime * 0.5;
                    radius = radius * (1 - centeringFactor) + centerConnection * centeringFactor;
                }
            }

            // Height reduction factor changes based on phase
            let heightFactor;
            if (timeBasedFlattening < 0.5) {
                heightFactor = 1; // Full height in convex phase
            } else if (timeBasedFlattening < 0.75) {
                // Gradual height reduction in cylinder phase
                const phaseTime = (timeBasedFlattening - 0.5) / 0.25;
                heightFactor = 1 - phaseTime * 0.2; // Reduce by up to 20%
            } else {
                // Accelerated height reduction in final phase
                const phaseTime = (timeBasedFlattening - 0.75) / 0.25;
                heightFactor = 0.8 - phaseTime * 0.8; // From 80% to 0%
            }

            // Calculate position
            const x = radius * Math.cos(theta);
            const y = -height * heightFactor;
            const z = radius * Math.sin(theta);

            target.set(x, y, z);
        },
        40, // Higher mesh resolution along height
        40  // Higher mesh resolution around circumference
    );

    // Apply the new geometry
    innerConeMesh.geometry = newConeGeometry;

    // Update position to match the current funnel depth
    innerConeMesh.position.y = -funnelDepth;

    // Update opacity (more transparent with time)
    innerConeMesh.material.opacity = 0.3 * (1 - timeBasedFlattening * 0.5);
}

// Create tunnel rings to enhance the visual effect
function createTunnelRings() {
    const tunnelSegments = [];
    const tunnelMaterials = [];

    for (let i = 0; i < TUNNEL_SEGMENTS; i++) {
        const t = i / (TUNNEL_SEGMENTS - 1); // Normalized position along the path

        // Position starts at event horizon and goes downward
        const y = -t * TUNNEL_LENGTH;

        // Radius starts at event horizon and increases as you go deeper (inverse cone)
        const radius = EVENT_HORIZON_RADIUS * (1 + t * t * TUNNEL_END_SCALE);

        // Create segment with appropriate radius
        const segmentGeometry = new THREE.TorusGeometry(radius, 0.1, 8, 50);
        const segmentMaterial = new THREE.MeshPhongMaterial({
            color: 0x6699ff,
            emissive: 0x3366cc,
            transparent: true,
            opacity: 0.4 * (1 - t * 0.8), // Fade out toward the end
            side: THREE.DoubleSide
        });

        // Position the segment
        const segment = new THREE.Mesh(segmentGeometry, segmentMaterial);
        segment.position.set(0, y, 0);
        segment.rotation.x = Math.PI / 2; // Align with the horizontal plane

        // Store original properties for time evolution
        segment.userData = {
            originalY: y,
            originalRadius: radius,
            t: t // Position along tunnel
        };

        tunnelSegments.push(segment);
        tunnelMaterials.push(segmentMaterial);
        scene.add(segment);
    }

    // Store the segments for animation
    tunnelMesh = {
        segments: tunnelSegments,
        materials: tunnelMaterials
    };
}

// Create the event horizon visualization
function createEventHorizon() {
    const eventHorizonGeometry = new THREE.SphereGeometry(EVENT_HORIZON_RADIUS, 64, 64);
    const eventHorizonMaterial = new THREE.MeshPhongMaterial({
        color: 0x006699,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        emissive: 0x006699,
        emissiveIntensity: 0.2,
        shininess: 100
    });

    eventHorizon = new THREE.Mesh(eventHorizonGeometry, eventHorizonMaterial);
    scene.add(eventHorizon);
}

// Update event horizon based on time value
function updateEventHorizonForTime() {
    if (!eventHorizon) return;

    // As time progresses, the event horizon radius increases and it becomes more transparent
    const timeBasedFlattening = timeValue / 100; // 0 to 1 based on time slider
    const baseRadius = EVENT_HORIZON_RADIUS;
    const expansionFactor = 1 + timeBasedFlattening * 2;
    const newRadius = baseRadius * expansionFactor;

    // Update geometry
    eventHorizon.geometry.dispose();
    eventHorizon.geometry = new THREE.SphereGeometry(newRadius, 64, 64);

    // Update opacity - becomes more transparent as time progresses
    eventHorizon.material.opacity = 0.4 * (1 - timeBasedFlattening * 0.5);

    // Update emissive intensity - glows more as time progresses
    eventHorizon.material.emissiveIntensity = 0.2 + timeBasedFlattening * 0.4;
}

// Create particles to visualize matter falling into the black hole and terminal state particles
function createParticles() {
    const particleGeometry = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    const particleColors = new Float32Array(PARTICLE_COUNT * 3);
    const particleVelocities = [];

    // Initialize particles in a spherical distribution around the black hole
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        // Position
        const radius = 30 * Math.random() + 5;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        particlePositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        particlePositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        particlePositions[i * 3 + 2] = radius * Math.cos(phi);

        // Velocity (initial direction toward the black hole with some tangential component)
        const velocity = new THREE.Vector3(
            -particlePositions[i * 3] * 0.01,
            -particlePositions[i * 3 + 1] * 0.01,
            -particlePositions[i * 3 + 2] * 0.01
        );

        // Add some tangential velocity for orbital effects
        const tangent = new THREE.Vector3(
            -particlePositions[i * 3 + 1],
            particlePositions[i * 3],
            0
        ).normalize().multiplyScalar(0.02 * Math.random());

        velocity.add(tangent);
        particleVelocities.push(velocity);

        // Color - blue for regular universe, red for terminal expansion state
        if (i < PARTICLE_COUNT * 0.8) {
            // Regular universe particles (blue)
            particleColors[i * 3] = 0.0;
            particleColors[i * 3 + 1] = 0.5;
            particleColors[i * 3 + 2] = 1.0;
        } else {
            // Terminal expansion state particles (red)
            particleColors[i * 3] = 1.0;
            particleColors[i * 3 + 1] = 0.2;
            particleColors[i * 3 + 2] = 0.0;
        }
    }

    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    particleGeometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));

    const particleMaterial = new THREE.PointsMaterial({
        size: 0.2,
        vertexColors: true,
        transparent: true,
        opacity: 0.8
    });

    particleSystem = new THREE.Points(particleGeometry, particleMaterial);
    particleSystem.userData.velocities = particleVelocities;
    scene.add(particleSystem);
}

// Create Hawking radiation visualization
function createHawkingRadiation() {
    const radiationGeometry = new THREE.BufferGeometry();
    const radiationPositions = new Float32Array(HAWKING_RADIATION_PARTICLE_COUNT * 3);
    const radiationColors = new Float32Array(HAWKING_RADIATION_PARTICLE_COUNT * 3);
    const radiationVelocities = [];

    // Initialize Hawking radiation particles from the event horizon
    for (let i = 0; i < HAWKING_RADIATION_PARTICLE_COUNT; i++) {
        // Position on event horizon surface
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        radiationPositions[i * 3] = EVENT_HORIZON_RADIUS * Math.sin(phi) * Math.cos(theta);
        radiationPositions[i * 3 + 1] = EVENT_HORIZON_RADIUS * Math.sin(phi) * Math.sin(theta);
        radiationPositions[i * 3 + 2] = EVENT_HORIZON_RADIUS * Math.cos(phi);

        // Velocity (outward from black hole)
        const velocity = new THREE.Vector3(
            radiationPositions[i * 3] * 0.01,
            radiationPositions[i * 3 + 1] * 0.01,
            radiationPositions[i * 3 + 2] * 0.01
        );

        radiationVelocities.push(velocity);

        // Color based on temperature/frequency using the mathematical model
        const frequency = 1e12 * Math.random(); // Random frequency in the THz range
        const correlationFactor = BlackHoleMath.calculateHawkingRadiationCorrelation(frequency, BLACK_HOLE_MASS);

        // Map correlation factor to color (purple to yellow)
        const normalizedFactor = Math.min(correlationFactor * 10, 1);
        radiationColors[i * 3] = 0.6 + normalizedFactor * 0.4; // Red component
        radiationColors[i * 3 + 1] = 0.2 + normalizedFactor * 0.8; // Green component
        radiationColors[i * 3 + 2] = 0.8 - normalizedFactor * 0.6; // Blue component
    }

    radiationGeometry.setAttribute('position', new THREE.BufferAttribute(radiationPositions, 3));
    radiationGeometry.setAttribute('color', new THREE.BufferAttribute(radiationColors, 3));

    const radiationMaterial = new THREE.PointsMaterial({
        size: 0.1,
        vertexColors: true,
        transparent: true,
        opacity: 0.6
    });

    hawkingRadiationParticles = new THREE.Points(radiationGeometry, radiationMaterial);
    hawkingRadiationParticles.userData.velocities = radiationVelocities;
    hawkingRadiationParticles.visible = showingHawkingRadiation;
    scene.add(hawkingRadiationParticles);
}

// Update particle positions in animation loop using the mathematical model
function updateParticles() {
    const positions = particleSystem.geometry.attributes.position;
    const velocities = particleSystem.userData.velocities;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const i3 = i * 3;

        // Get current position
        const x = positions.array[i3];
        const y = positions.array[i3 + 1];
        const z = positions.array[i3 + 2];

        // Calculate distance from center
        const distance = Math.sqrt(x * x + y * y + z * z);

        // Scale for visualization
        const visualScale = EVENT_HORIZON_RADIUS / SCHWARZSCHILD_RADIUS;
        const scaledDistance = distance / visualScale;

        // Apply different behaviors based on distance
        if (distance < EVENT_HORIZON_RADIUS * 0.8) {
            // Inside event horizon - particle is in terminal state
            // Move particles down the tunnel toward the terminal state
            const tunnelProgress = Math.min((EVENT_HORIZON_RADIUS - distance) / EVENT_HORIZON_RADIUS, 1);

            // Accelerate down the tunnel
            positions.array[i3 + 1] -= 0.1 * (1 + tunnelProgress * 2);

            // If particle gets too far down the tunnel, reset it
            if (positions.array[i3 + 1] < -TUNNEL_LENGTH) {
                // Move it back outside the event horizon in present universe
                const r = EVENT_HORIZON_RADIUS * 5 * (1 + Math.random());
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);

                positions.array[i3] = r * Math.sin(phi) * Math.cos(theta);
                positions.array[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
                positions.array[i3 + 2] = r * Math.cos(phi);
            }

            // Expand particles radially as they go deeper (Big Rip effect)
            const expansionFactor = 1 + 0.02 * Math.abs(positions.array[i3 + 1]) / EVENT_HORIZON_RADIUS;
            positions.array[i3] *= expansionFactor;
            positions.array[i3 + 2] *= expansionFactor;

        } else if (distance < EVENT_HORIZON_RADIUS * 1.5) {
            // Near event horizon - apply spaghettification using our mathematical model
            const spaghettificationForce = BlackHoleMath.calculateSpaghettificationForce(
                scaledDistance,
                SCHWARZSCHILD_RADIUS,
                BLACK_HOLE_MASS
            );

            // Scale the force for visualization
            const visualForce = Math.min(spaghettificationForce * 1e20, 0.1);

            const direction = new THREE.Vector3(x, y, z).normalize();

            // Apply the spaghettification effect
            positions.array[i3] -= direction.x * visualForce;
            positions.array[i3 + 1] -= direction.y * visualForce;
            positions.array[i3 + 2] -= direction.z * visualForce;
        } else {
            // Normal space - apply standard velocity and gravitational effects
            positions.array[i3] += velocities[i].x;
            positions.array[i3 + 1] += velocities[i].y;
            positions.array[i3 + 2] += velocities[i].z;

            // Apply gravitational acceleration
            const direction = new THREE.Vector3(x, y, z).normalize();

            // Calculate time dilation for visualization of relativistic effects
            const timeDilation = distance > EVENT_HORIZON_RADIUS * 1.5
                ? BlackHoleMath.calculateTimeDilation(scaledDistance, SCHWARZSCHILD_RADIUS)
                : 1;

            // Slow down particles based on time dilation (visual effect)
            const timeFactor = 1 / Math.min(timeDilation, 100);

            // Apply gravitational force with time dilation effect
            const gravityStrength = 0.005 * timeFactor;

            velocities[i].x -= direction.x * gravityStrength;
            velocities[i].y -= direction.y * gravityStrength;
            velocities[i].z -= direction.z * gravityStrength;
        }
    }

    positions.needsUpdate = true;
}

// Update tunnel animation
function updateTunnel() {
    if (!tunnelMesh) return;

    // Animate the tunnel to create a flowing effect
    for (let i = 0; i < tunnelMesh.segments.length; i++) {
        const t = i / (tunnelMesh.segments.length - 1); // Normalized position
        const segment = tunnelMesh.segments[i];

        // Rotate segments to create a flowing effect
        segment.rotation.z += (0.01 + t * 0.01) * (1 - t); // Faster rotation near the entrance

        // Pulse the opacity for a dynamic effect
        const time = Date.now() * 0.001;
        const opacity = 0.3 + 0.1 * Math.sin(time * 2 + i * 0.5);
        const timeFactor = Math.max(0, 1 - (timeValue / 100) * 0.7); // Fade out at late times
        tunnelMesh.materials[i].opacity = opacity * (1 - t * 0.7) * timeFactor;
    }
}

// Update Hawking radiation particles
function updateHawkingRadiation() {
    if (!showingHawkingRadiation) return;

    const positions = hawkingRadiationParticles.geometry.attributes.position;
    const velocities = hawkingRadiationParticles.userData.velocities;

    for (let i = 0; i < HAWKING_RADIATION_PARTICLE_COUNT; i++) {
        const i3 = i * 3;

        // Get current position
        const x = positions.array[i3];
        const y = positions.array[i3 + 1];
        const z = positions.array[i3 + 2];

        // Calculate distance from center
        const distance = Math.sqrt(x * x + y * y + z * z);

        // Move outward
        positions.array[i3] += velocities[i].x;
        positions.array[i3 + 1] += velocities[i].y;
        positions.array[i3 + 2] += velocities[i].z;

        // If particle gets too far, reset it to the event horizon
        if (distance > EVENT_HORIZON_RADIUS * 20) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);

            positions.array[i3] = EVENT_HORIZON_RADIUS * Math.sin(phi) * Math.cos(theta);
            positions.array[i3 + 1] = EVENT_HORIZON_RADIUS * Math.sin(phi) * Math.sin(theta);
            positions.array[i3 + 2] = EVENT_HORIZON_RADIUS * Math.cos(phi);
        }
    }

    positions.needsUpdate = true;
}

// Handle window resize
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// Animation loop
function animate() {
    requestAnimationFrame(animate);

    if (animationActive) {
        // Rotate the event horizon for visual effect
        if (eventHorizon) {
            eventHorizon.rotation.y += 0.005;
        }

        // Update particles
        updateParticles();
        updateHawkingRadiation();
        updateTunnel();
    }

    // Render the scene
    renderer.render(scene, camera);
    controls.update();
}

// Toggle animation pause/play
function toggleAnimation() {
    animationActive = !animationActive;
    document.getElementById('toggle-animation').textContent = animationActive ? 'Pause' : 'Play';
}

// Toggle info panel visibility
function toggleInfoPanel() {
    const infoPanel = document.getElementById('info-panel');
    infoPanel.classList.toggle('hidden');
}

// Close info panel
function closeInfoPanel() {
    document.getElementById('info-panel').classList.add('hidden');
}

// Toggle Hawking radiation visualization
function toggleHawkingRadiation() {
    showingHawkingRadiation = !showingHawkingRadiation;
    hawkingRadiationParticles.visible = showingHawkingRadiation;
    document.getElementById('toggle-hawking').textContent =
        showingHawkingRadiation ? 'Hide Hawking Radiation' : 'Show Hawking Radiation';
}

// Add additional button
document.addEventListener('DOMContentLoaded', function() {
    const controlsDiv = document.getElementById('controls');
    const hawkingButton = document.createElement('button');
    hawkingButton.id = 'toggle-hawking';
    hawkingButton.textContent = 'Show Hawking Radiation';
    hawkingButton.addEventListener('click', toggleHawkingRadiation);
    controlsDiv.appendChild(hawkingButton);
});

// Initialize the visualization
init();
