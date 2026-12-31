const answer = (level, reason) => JSON.stringify({
  scene_description: 'A baby on a play mat in the living room',
  subjects: [{ type: 'Baby', state: 'Crawling', confidence: 0.9 }],
  safety_assessment: { level, reason }
});

describe('Daily summary', () => {
  beforeEach(() => {
    cy.visit('/');
    cy.window().should('have.prop', 'appReady', true);
  });

  it('is hidden without any checks', () => {
    cy.get('#tab-history').click();
    cy.get('#daily-summary').should('not.be.visible');
  });

  it('counts today\'s checks and shows the latest concern, without extra AI requests', () => {
    cy.startCamera();
    cy.window().then((win) => {
      cy.stub(win, 'analyzeImage').resolves(answer('Warning', 'Baby is near a loose cable')).as('analyze');
    });
    cy.get('#take-snapshot').click();
    cy.get('#scene-text').should('contain', 'play mat');
    cy.get('#tab-history').click();
    cy.get('#daily-summary')
      .should('contain', '1 checks: 0 safe, 1 warning, 0 danger')
      .and('contain', 'Seen: Baby')
      .and('contain', 'Baby is near a loose cable');
    cy.get('@analyze').should('have.been.calledOnce');

    cy.window().then((win) => cy.stub(win, 'confirm').returns(true));
    cy.get('#clear-history').click();
    cy.get('#daily-summary').should('not.be.visible');
  });
});
