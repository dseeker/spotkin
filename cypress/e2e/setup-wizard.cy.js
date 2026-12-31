// Helpers for the current wizard: disclaimer, monitor type, camera, zones, alerts
const next = () => cy.get('#setup-next').click();
const acceptDisclaimer = () => {
    cy.get('#disclaimer-agreement').check();
    next();
};
const chooseMonitorType = (type) => cy.get(`input[name="monitor-type"][value="${type}"] + .monitor-type-card`).click();
const stepHeading = () => cy.get('#setup-wizard .setup-step:not(.hidden) h3').scrollIntoView().should('be.visible');

describe('Setup Wizard', () => {
    beforeEach(() => {
        cy.visit('/');
        // Clear setup completion flag to ensure wizard shows
        cy.window().then((win) => {
            win.localStorage.removeItem('spotkin-setup-completed');
        });
    });

    it('should show setup wizard on first visit', () => {
        cy.visit('/', {
            onBeforeLoad(win) {
                win.firstVisit = true;
                win.localStorage.clear();
            }
        });
        cy.get('#setup-wizard', { timeout: 10000 }).should('be.visible');
        cy.get('#setup-wizard .wizard-title').should('contain', 'Welcome to SpotKin');
    });

    it('should complete full setup wizard flow - Baby Monitor', () => {
        // Trigger setup wizard manually
        cy.window().then((win) => {
            win.showSetupWizard();
        });

        cy.get('#setup-wizard').should('be.visible');

        // Step 1: Monitor Type Selection
        stepHeading().should('contain', 'Important Safety Notice');
        acceptDisclaimer();
        stepHeading().should('contain', 'What would you like to monitor?');
        chooseMonitorType('baby');
        next();

        // Step 2: Camera Setup
        stepHeading().should('contain', 'Camera Setup');
        next();

        // Step 3: Monitoring Zones
        stepHeading().should('contain', 'Set Monitoring Zones');
        next();

        // Step 4: Alert Preferences
        stepHeading().should('contain', 'Alert Preferences');
        cy.get('#wizard-movement-alerts').check();
        cy.get('#wizard-safety-alerts').check();
        cy.get('#setup-finish').click();

        // Verify completion
        cy.get('#setup-wizard').should('not.be.visible');
        cy.get('.bg-green-600').should('be.visible').and('contain', 'Setup Complete!');
    });

    it('should complete full setup wizard flow - Pet Monitor', () => {
        cy.window().then((win) => {
            win.showSetupWizard();
        });

        cy.get('#setup-wizard').should('be.visible');

        // Step 1: Pet monitoring
        acceptDisclaimer();
        chooseMonitorType('pet');
        next();

        // Step 2: Camera positioning for pet
        next();

        // Step 3: Pet monitoring zones
        next();

        // Step 4: Pet alerts
        cy.get('#wizard-unusual-behavior').check();
        cy.get('#wizard-safety-alerts').check();
        cy.get('#setup-finish').click();

        cy.get('#setup-wizard').should('not.be.visible');
    });

    it('should handle navigation between steps', () => {
        cy.window().then((win) => {
            win.showSetupWizard();
        });

        // Go forward through steps
        acceptDisclaimer();
        chooseMonitorType('general');
        next();
        
        next();

        // Go back
        cy.get('#setup-prev').click();
        stepHeading().should('contain', 'Camera Setup');

        // Go back again
        cy.get('#setup-prev').click();
        stepHeading().should('contain', 'What would you like to monitor?');
    });

    it('should show validation errors for incomplete steps', () => {
        cy.window().then((win) => {
            win.showSetupWizard();
        });

        // Try to proceed without accepting the disclaimer
        next();
        cy.get('.bg-red-600').should('be.visible').and('contain', 'Please read and accept the safety disclaimer');
        acceptDisclaimer();

        // Try to proceed without selecting monitor type
        next();
        cy.get('.bg-red-600').should('be.visible').and('contain', 'Please select a monitoring type');

        // Select type and proceed
        chooseMonitorType('baby');
        next();

        // Proceeding without a camera asks for confirmation; declining stays on the step
        cy.window().then((win) => {
            cy.stub(win, 'confirm').as('confirm').returns(false);
        });
        next();
        cy.get('@confirm').should('have.been.calledWithMatch', 'Camera preview not set up');
        stepHeading().should('contain', 'Camera Setup');
    });

    it('should close wizard without completing', () => {
        cy.window().then((win) => {
            win.showSetupWizard();
        });

        cy.get('#setup-wizard').should('be.visible');
        cy.get('#setup-wizard-close').click();
        cy.get('#setup-wizard').should('not.be.visible');

        // Setup should not be marked as completed
        cy.window().then((win) => {
            const completed = win.localStorage.getItem('spotkin-setup-completed');
            expect(completed).to.equal('false'); // closed, so it will not reopen
        });
    });

    it('should persist setup data to localStorage', () => {
        cy.window().then((win) => {
            win.showSetupWizard();
        });

        // Complete setup
        acceptDisclaimer();
        chooseMonitorType('baby');
        next();
        
        next();
        
        next();
        
        cy.get('#wizard-movement-alerts').check();
        cy.get('#setup-finish').click();

        // Verify data persisted
        cy.window().then((win) => {
            const completed = win.localStorage.getItem('spotkin-setup-completed');
            expect(completed).to.equal('true');
        });
    });

    it('should not show wizard on subsequent visits', () => {
        // Complete setup first
        cy.window().then((win) => {
            win.localStorage.setItem('spotkin-setup-completed', 'true');
        });

        cy.reload();
        cy.get('#setup-wizard').should('not.be.visible');
    });

    it('should allow manual access to setup wizard from preferences', () => {
        // Mark setup as completed
        cy.window().then((win) => {
            win.localStorage.setItem('spotkin-setup-completed', 'true');
        });

        // Open preferences
        cy.get('#preferences-btn').click();
        cy.get('#preferences-modal').should('be.visible');

        // Click setup wizard button
        cy.get('button').contains('Run Setup Wizard').click();
        cy.get('#setup-wizard').should('be.visible');
    });

    it('should show dynamic content based on monitor type selection', () => {
        cy.window().then((win) => {
            win.showSetupWizard();
        });

        // Test baby monitoring content
        acceptDisclaimer();
        chooseMonitorType('baby');
        next();
        cy.get('#positioning-tips').should('be.visible').and('contain', 'entire crib');

        // Go back and test pet monitoring
        cy.get('#setup-prev').click();
        chooseMonitorType('pet');
        next();
        cy.get('#positioning-tips').should('be.visible').and('contain', 'main activity areas');
    });

    it('should apply the choices and keep the other settings', () => {
        cy.window().then((win) => {
            win.userPreferences.movementThreshold = 1700;
            win.showSetupWizard();
        });

        acceptDisclaimer();
        chooseMonitorType('baby');
        next();
        cy.window().then((win) => cy.stub(win, 'confirm').returns(true));
        next();
        next();
        cy.get('#wizard-sensitivity').select('high');
        cy.get('#wizard-movement-alerts').uncheck();
        cy.get('#wizard-sound-alerts').uncheck();
        cy.get('#setup-finish').click();

        // Saved, not just in memory: check after a reload
        cy.wait(1000);
        cy.reload();
        cy.window().should('have.prop', 'appReady', true);
        cy.window().its('userPreferences').should((prefs) => {
            expect(prefs).to.include({
                analysisSensitivity: 'high',
                alertMovement: false,
                alertSafety: true,
                soundAlerts: false,
                monitorType: 'baby',
                movementThreshold: 1700
            });
        });
    });

    it('should show the real camera on the camera step', () => {
        cy.window().then((win) => win.showSetupWizard());
        acceptDisclaimer();
        chooseMonitorType('pet');
        next();
        cy.get('#wizard-start-camera').click();
        cy.get('#wizard-camera-preview video').should(($video) => {
            expect($video[0].videoWidth).to.be.greaterThan(0);
        });
    });

    it('should not open again after being closed with the X', () => {
        cy.visit('/', {
            onBeforeLoad(win) {
                // Only the first load is a first visit; the reload keeps storage
                if (!win.sessionStorage.getItem('visited')) {
                    win.sessionStorage.setItem('visited', '1');
                    win.firstVisit = true;
                    win.localStorage.clear();
                }
            }
        });
        cy.get('#setup-wizard').should('be.visible');
        cy.get('#setup-wizard-close').click();
        cy.reload();
        cy.window().should('have.prop', 'appReady', true);
        cy.get('#setup-wizard').should('not.be.visible');
    });

    it('should not open by itself when a link asks for something else', () => {
        cy.visit('/?action=history', {
            onBeforeLoad(win) {
                win.firstVisit = true;
                win.localStorage.clear();
            }
        });
        cy.window().should('have.prop', 'appReady', true);
        cy.get('#setup-wizard').should('not.be.visible');
    });
});
