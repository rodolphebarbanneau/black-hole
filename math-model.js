/**
 * Mathematical model for "Folded Infinity" black hole theory
 * 
 * This file contains the core mathematical calculations that represent
 * the black hole as a spacetime fold connecting present universe with
 * terminal expansion states
 */

// Constants
const GRAVITATIONAL_CONSTANT = 6.67430e-11; // Newton's gravitational constant
const SPEED_OF_LIGHT = 299792458; // Speed of light in m/s
const DARK_ENERGY_DENSITY = 6.9e-27; // kg/m³, approximate current value
const TERMINAL_EXPANSION_FACTOR = 1e12; // Factor representing terminal state expansion

/**
 * Calculate the Schwarzschild radius for a given mass
 * @param {number} mass - Mass in kg
 * @return {number} - Schwarzschild radius in meters
 */
function calculateSchwarzschildRadius(mass) {
    return (2 * GRAVITATIONAL_CONSTANT * mass) / (SPEED_OF_LIGHT * SPEED_OF_LIGHT);
}

/**
 * Folding transformation function Φ that maps present spacetime to terminal spacetime
 * As described in Section 2.1 of the paper
 * @param {number} r - Radial distance from black hole center
 * @param {number} schwarzschildRadius - The event horizon radius
 * @return {number} - Transformed spacetime coordinate
 */
function spacetimeFoldingTransformation(r, schwarzschildRadius) {
    if (r >= schwarzschildRadius) {
        // Outside event horizon - normal spacetime
        return r;
    } else {
        // Inside event horizon - folded spacetime connecting to terminal state
        // Φ: ℳ_present → ℳ_terminal
        const foldFactor = Math.pow(schwarzschildRadius / r, 2);
        return r * TERMINAL_EXPANSION_FACTOR * foldFactor;
    }
}

/**
 * Calculate the scale function Λ(r) described in Section 2.2
 * This represents how the metric tensor field inside the event horizon 
 * relates to the terminal expansion state
 * @param {number} r - Radial distance from black hole center
 * @param {number} schwarzschildRadius - The event horizon radius
 * @return {number} - Scale function value
 */
function calculateScaleFunction(r, schwarzschildRadius) {
    if (r >= schwarzschildRadius) {
        return 1; // No scaling outside event horizon
    } else {
        // As r approaches 0, Λ(r) approaches infinity
        return schwarzschildRadius / Math.max(r, 1e-10);
    }
}

/**
 * Calculate the tidal forces (spaghettification) experienced at a given radius
 * As described in Section 2.3, this is reinterpreted as terminal expansion forces
 * @param {number} r - Radial distance from black hole center
 * @param {number} schwarzschildRadius - The event horizon radius
 * @param {number} mass - Black hole mass in kg
 * @return {number} - Force experienced (in N/kg)
 */
function calculateSpaghettificationForce(r, schwarzschildRadius, mass) {
    if (r >= schwarzschildRadius) {
        // Outside event horizon - conventional tidal forces
        return 2 * GRAVITATIONAL_CONSTANT * mass / Math.pow(r, 3);
    } else {
        // Inside event horizon - reinterpreted as terminal expansion forces
        // F_tidal = F_dark_energy(Φ(x))
        const expandedRadius = spacetimeFoldingTransformation(r, schwarzschildRadius);
        return DARK_ENERGY_DENSITY * expandedRadius * Math.pow(TERMINAL_EXPANSION_FACTOR, 2);
    }
}

/**
 * Calculate time dilation factor at a given radius
 * As described in Section 3, representing the temporal transformation
 * @param {number} r - Radial distance from black hole center
 * @param {number} schwarzschildRadius - The event horizon radius
 * @return {number} - Time dilation factor (t_interior / t_exterior)
 */
function calculateTimeDilation(r, schwarzschildRadius) {
    if (r > schwarzschildRadius) {
        // Standard gravitational time dilation outside event horizon
        return 1 / Math.sqrt(1 - schwarzschildRadius / r);
    } else {
        // Inside event horizon - time "fast forwards" toward terminal state
        // η(r) function that increases as r decreases
        return TERMINAL_EXPANSION_FACTOR * (schwarzschildRadius / Math.max(r, 1e-10));
    }
}

/**
 * Calculate the Hawking radiation spectrum modification factor
 * As described in Section 4.1, representing information leakage from terminal state
 * @param {number} frequency - Radiation frequency
 * @param {number} mass - Black hole mass
 * @return {number} - Correlation factor C_terminal(ω)
 */
function calculateHawkingRadiationCorrelation(frequency, mass) {
    const baseSpectrum = 1 / (Math.exp(8 * Math.PI * frequency * GRAVITATIONAL_CONSTANT * mass / SPEED_OF_LIGHT) - 1);
    const correlationFactor = 1 + 0.1 * Math.sin(frequency * TERMINAL_EXPANSION_FACTOR / 1e12);
    
    return baseSpectrum * correlationFactor;
}

// Export all functions
export {
    calculateSchwarzschildRadius,
    spacetimeFoldingTransformation,
    calculateScaleFunction,
    calculateSpaghettificationForce,
    calculateTimeDilation,
    calculateHawkingRadiationCorrelation
}; 