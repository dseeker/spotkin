# SpotKin

SpotKin turns a phone or laptop with a camera into a monitor for babies, pets and home, for short, temporary use such as pet-sitting or a quick errand. No download and no account. It is a proof of concept: **do not rely on it for anyone's safety.**

## Vision & Mission

Our vision is to give every parent and caregiver true peace of mind through smart, caring eyes. We believe an ordinary smartphone can become an intelligent guardian, silently watching over babies, pets, and homes with the sensitivity and understanding of a trusted sitter.

Our mission is to transform off-the-shelf devices into AI-powered "nannies" that see and understand the scene, delivering only meaningful alerts and replacing frantic checking with calm confidence.

## Features

- Camera snapshots, and monitoring every 5 seconds to 1 minute. Unchanged frames are not sent again.
- AI analysis of each picture: scene, subjects, and a safe / warning / danger rating. Needs an internet connection.
- Alert sounds, optional voice alerts, and browser notifications where the browser allows them without a service worker (not on Android Chrome).
- Monitoring zones drawn on the camera picture, a history timeline and a summary of today's checks.
- Pairing with a second device by QR code to see results and live video.
- A first-visit setup wizard and a searchable FAQ.

**Privacy:** camera pictures are sent through Endemic Media Relay to a third-party AI model for analysis. Settings and history stay in the browser.

## Installation & Setup

### Prerequisites

- Node.js (v16+)
- npm or yarn
- A modern web browser (Chrome recommended for best PWA experience)

### Option 1: Running with a Local Web Server (Recommended)

The application uses Puter.js for AI image analysis, which requires the application to be served from a web server due to security restrictions with the `file://` protocol.

1. Clone this repository:
   ```bash
   git clone https://github.com/dseeker/spotkin.git
   cd spotkin
   ```

2. Install http-server globally (if not already installed):
   ```bash
   npm install -g http-server
   ```

3. Start the local web server:
   ```bash
   npm run start-app
   # or alternatively: http-server -p 8080
   ```

4. Open a browser and navigate to:
   ```
   http://localhost:3000
   # or http://localhost:8080 if using http-server directly
   ```

5. **Install as PWA** (Recommended):
   - Look for the install prompt in your browser
   - On mobile: Add to Home Screen from browser menu
   - Enable notifications in Settings for critical alerts
   - The app does not work offline

### Option 2: Opening the HTML File Directly

While opening the index.html file directly in a browser is possible, the Puter.js AI functionality and PWA features will not work due to security restrictions on the `file://` protocol. However, you can still see the UI and test the mock AI functionality:

1. Clone this repository
2. Open `index.html` in your browser
3. The application will detect that Puter.js is unavailable and activate the mock AI module
4. **Note**: the camera and notifications require HTTPS or localhost

## Development Documentation

Detailed documentation for developers can be found in the `docs` directory:

- [Development Roadmap](docs/ROADMAP.md) - Strategic objectives and planned features
- [Implementation Tasks](docs/TASKS.md) - Specific coding tasks and priorities
- [Market Analysis](docs/MARKET-ANALYSIS.md) - Competitive landscape and positioning
- [UX Guidelines](docs/UX-GUIDELINES.md) - User experience principles and design standards
- [Technical Architecture](docs/TECHNICAL-ARCHITECTURE.md) - System design and code organization

## Testing & Quality Assurance

### Running Tests

```bash
# Run all tests
npm test

# Run PWA-specific tests
npm run test:pwa

# Run Lighthouse PWA audit
npm run lighthouse:pwa

# Validate PWA implementation
npm run validate-manifest

# Generate PWA icons
npm run generate-icons
```

Unit tests run with `npm run test:unit`; browser tests are in `cypress/e2e`. Current results are in [docs/TASKS.md](docs/TASKS.md).

## Troubleshooting

### Common Issues

1. **Puter.js Error: Unsupported Protocol**
   - **Symptom**: Error message stating "Puter.js Error: Unsupported Protocol"
   - **Cause**: Opening the application directly via the file:/// protocol
   - **Solution**: Serve the application through a web server using http-server as described above

2. **Camera Permission Issues**
   - **Symptom**: Camera fails to initialize or shows a black screen
   - **Cause**: Browser permissions not granted or blocked
   - **Solution**: Check browser settings and ensure camera permissions are allowed for the site

3. **AI Analysis Errors**
   - **Symptom**: AI analysis fails with error messages
   - **Cause**: Connection issues with Puter AI service or malformed requests
   - **Solution**: Ensure you're connected to the internet and try refreshing the page

4. **PWA Installation Issues**
   - **Symptom**: No install prompt appears or PWA features don't work
   - **Cause**: Running on file:// protocol or unsupported browser
   - **Solution**: Use localhost or HTTPS, ensure browser supports PWA features

5. **Notification Permission Denied**
   - **Symptom**: Notifications don't appear despite being enabled
   - **Cause**: Browser notifications blocked or unsupported
   - **Solution**: Check browser notification settings and allow notifications for the site

6. **Puppeteer Chrome Installation Issues**
   - **Symptom**: Error about "Could not find Chrome" when using Puppeteer
   - **Solution**: Install the specific Chrome version that Puppeteer requires:
     ```bash
     npx puppeteer browsers install chrome@131.0.6778.204
     ```

## Mock AI Mode

When running locally without access to the Puter AI API, the application automatically activates a mock AI module that provides random test responses to demonstrate the functionality. This allows you to test the UI and features without requiring an active internet connection or API access.

## Contributing

We welcome contributions to SpotKin! Please see our [Contributing Guidelines](docs/CONTRIBUTING.md) for more information on how to get involved.

## Technologies Used

### **Frontend Technologies**
- **HTML5, CSS3, JavaScript (ES6+)**: Modern web standards with async/await patterns
- **Tailwind CSS**: Utility-first responsive styling with custom components
- **Font Awesome**: Comprehensive icon library for visual feedback and UI elements
- **SVG Graphics**: Interactive zone drawing and visual overlays

### **AI & Analysis**
- **Puter.js**: AI-powered image analysis with context-aware prompting
- **Advanced Prompt Engineering**: Dynamic sensitivity-based AI instruction generation
- **Temporal Analysis Algorithms**: Multi-frame movement detection and pattern recognition
- **Severity Classification**: Intelligent risk assessment with keyword analysis

### **Testing & Quality Assurance** 
- **Cypress Testing Framework**: Comprehensive E2E and unit testing suite with PWA-specific commands
- **Error Detection System**: Real-time JavaScript error monitoring with 3 specialized test suites
- **PWA Testing Infrastructure**: Automated validation, Lighthouse integration, and compliance scoring
- **Visual Regression Testing**: Automated screenshot analysis and comparison
- **Accessibility Testing**: WCAG compliance validation and keyboard navigation
- **Performance Monitoring**: Lighthouse auditing with automated performance metrics
- **Custom Test Commands**: Domain-specific testing utilities for PWA and workflow validation
- **CI/CD Integration**: Automated error validation with production deployment confidence metrics

### **Data & Storage**
- **Local Storage API**: Persistent user preferences and monitoring history
- **Web Audio API**: Dynamic sound generation with severity-based patterns
- **Canvas API**: Image processing and frame analysis capabilities

### **Architecture & Performance**
- **Event-Driven Design**: Modular architecture with loose coupling and message passing
- **Error Handling**: Comprehensive exception management and recovery
- **Performance Optimization**: Efficient DOM manipulation, memory management, and resource caching
- **Mobile-First Design**: Responsive UI optimized for touch interfaces and PWA installation

## Future Development

Ideas for later:

**🎯 Customer-Focused Enhancements:**
- Cross-device monitoring with QR code pairing for remote access
- Advanced health & activity tracking with interactive histograms and timelines
- AI-powered daily summaries with intelligent insights and pattern recognition  
- Telemedicine integration for veterinary consultations
- Voice control with smart assistant integration

**🚀 Platform Expansion:**
- App store distribution (Google Play Store, Apple App Store) via PWA packaging
- Smart home integration (Alexa, Google Home, Apple HomeKit) with voice control
- Advanced automation rules and custom scheduling features
- Enterprise dashboard for professional monitoring use cases

See our [Development Roadmap](docs/ROADMAP.md) for detailed strategic planning and [Implementation Tasks](docs/TASKS.md) for specific technical objectives.

## License

MIT

## Acknowledgments

- Inspired by the PetSpot vision document
- Special thanks to the Puter.js team for their AI vision capabilities
