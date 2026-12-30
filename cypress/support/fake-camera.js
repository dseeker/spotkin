// The test browser has no camera: serve a drawn, moving picture instead.
Cypress.on('window:before:load', (win) => {
    if (!win.navigator.mediaDevices) return;
    win.navigator.mediaDevices.getUserMedia = async () => {
        const canvas = win.document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        const context = canvas.getContext('2d');
        let x = 0;
        const draw = () => {
            x = (x + 20) % 640;
            context.fillStyle = '#ddd';
            context.fillRect(0, 0, 640, 480);
            context.fillStyle = '#c00';
            context.fillRect(x, 200, 80, 80);
        };
        draw();
        win.setInterval(draw, 200);
        return canvas.captureStream(5);
    };
});
