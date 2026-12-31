const answer = (level, reason) => JSON.stringify({
  scene_description: 'A baby on a play mat in the living room',
  subjects: [{ type: 'Baby', state: 'Crawling', confidence: 0.9 }],
  safety_assessment: { level, reason }
});

describe('Notifications and monitoring zones', () => {
  beforeEach(() => {
    cy.visit('/', {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.localStorage.setItem('spotkin_app_version', '4.0.0');
        win.localStorage.setItem('spotkin-setup-completed', 'true');
        win.sent = [];
        win.Notification = function (title, options) { win.sent.push({ title, options }); this.close = () => {}; };
        win.Notification.permission = 'granted';
        win.Notification.requestPermission = () => Promise.resolve('granted');
      }
    });
    cy.window().should('have.prop', 'appReady', true);
    cy.startCamera();
  });

  const enableNotifications = () => {
    cy.get('#preferences-btn').click();
    cy.get('#notifications-enabled').scrollIntoView().check({ force: true });
    cy.get('#preferences-save').scrollIntoView().click();
  };

  it('sends a notification when monitoring finds a danger', () => {
    cy.window().then((win) => cy.stub(win, 'analyzeImage').resolves(answer('Danger', 'Baby is climbing the stairs')));
    enableNotifications();
    cy.get('#toggle-monitoring').click();
    cy.window().its('sent').should((sent) => {
      const alert = sent.find((n) => n.title.includes('High Priority'));
      expect(alert, 'danger notification').to.exist;
      expect(alert.options.body).to.include('climbing the stairs').and.include('baby');
      expect(alert.options).not.to.have.property('actions');
    });
  });

  it('sends no alert notification for a safe scene', () => {
    cy.window().then((win) => cy.stub(win, 'analyzeImage').resolves(answer('Safe', 'Nothing nearby')).as('analyze'));
    enableNotifications();
    cy.get('#toggle-monitoring').click();
    cy.get('#scene-text').should('contain', 'play mat');
    cy.window().its('sent').should((sent) => {
      expect(sent.filter((n) => /Alert/.test(n.title))).to.have.length(0);
    });
  });

  it('tells the AI which zones the user drew', () => {
    cy.window().then((win) => cy.stub(win, 'analyzeImage').resolves(answer('Safe', 'Nothing nearby')).as('analyze'));
    cy.get('#preferences-btn').click();
    cy.get('#zones-enabled').scrollIntoView().check({ force: true });
    cy.get('#add-zone').scrollIntoView().click();
    cy.get('#zone-overlay').scrollIntoView().then(($overlay) => {
      const box = $overlay[0].getBoundingClientRect();
      const at = (x, y) => ({ clientX: box.left + box.width * x, clientY: box.top + box.height * y, force: true });
      cy.wrap($overlay).trigger('mousedown', at(0.1, 0.2)).trigger('mousemove', at(0.5, 0.6)).trigger('mouseup', at(0.5, 0.6));
    });
    cy.get('#preferences-btn').click();
    cy.get('#preferences-save').scrollIntoView().click();
    cy.get('#take-snapshot').click();
    cy.get('@analyze').should('have.been.called');
    cy.get('@analyze').its('lastCall.args.1')
      .should('include', 'Priority Zones')
      .and('match', /Zone 1: (9|10|11)-(49|50|51)% across, (19|20|21)-(59|60|61)% down/);
  });
});
