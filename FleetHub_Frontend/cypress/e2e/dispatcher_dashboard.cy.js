describe('E2E: Dispatcher Fleet Dashboard & Session Flow', () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('E2E-DISP-01: logs in as dispatcher and renders live fleet dashboard', () => {
    cy.intercept('POST', '**/api/auth/login').as('loginRequest');

    cy.visit('/');

    cy.get('input[type="email"], input:not([type="password"])')
      .first()
      .clear()
      .type('dispatcher@fleethub.nl');

    cy.get('input[type="password"]')
      .clear()
      .type('password123');

    cy.contains('button', /inloggen/i).click();

    cy.wait('@loginRequest').its('response.statusCode').should('eq', 200);
    cy.contains('button', /uitloggen/i, { timeout: 10000 }).should('be.visible');
    cy.contains(/Fleet Dashboard|Dispatcher Overzicht/i, { timeout: 10000 }).should('be.visible');
    cy.contains(/Live Vlootkaart|Actieve Voertuigen/i, { timeout: 10000 }).should('be.visible');
  });

  it('E2E-DISP-02: logs out cleanly and returns to the public portal', () => {
    cy.intercept('POST', '**/api/auth/login').as('loginRequest');
    cy.visit('/');

    cy.get('input[type="email"], input:not([type="password"])')
      .first()
      .clear()
      .type('dispatcher@fleethub.nl');

    cy.get('input[type="password"]')
      .clear()
      .type('password123');

    cy.contains('button', /inloggen/i).click();
    cy.wait('@loginRequest').its('response.statusCode').should('eq', 200);

    cy.contains('button', /uitloggen/i, { timeout: 8000 }).should('be.visible').click();
    cy.contains('button', /inloggen/i, { timeout: 8000 }).should('be.visible');
  });
});
