// This script adds a feature to capture a screenshot of the visualization
document.addEventListener('DOMContentLoaded', function() {
    // Wait a short time to ensure the scene is fully initialized
    setTimeout(() => {
        // Create screenshot button
        const controlsDiv = document.getElementById('controls');
        const screenshotButton = document.createElement('button');
        screenshotButton.id = 'take-screenshot';
        screenshotButton.textContent = 'Take Screenshot';
        screenshotButton.style.backgroundColor = '#4caf50';

        // Add click handler
        screenshotButton.addEventListener('click', function() {
            const renderer = window.renderer; // Access the renderer from the global scope
            if (renderer) {
                // Create a link element to download the image
                const link = document.createElement('a');
                link.download = 'folded-infinity-visualization.png';

                // Render and convert to data URL
                renderer.render(window.scene, window.camera);
                link.href = renderer.domElement.toDataURL('image/png').replace('image/png', 'image/octet-stream');

                // Trigger download
                link.click();
            } else {
                console.error('Renderer not found in global scope');
                alert('Screenshot feature is not available. The renderer is not initialized.');
            }
        });

        // Add to controls
        controlsDiv.appendChild(screenshotButton);
    }, 1000); // Wait 1 second to ensure everything is loaded
});
