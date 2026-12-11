describe('E2E: Courier Authentication & Stop Delivery Flow', () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('E2E-COURIER-01: logs in as courier, loads active stops, and marks stop as delivered', () => {
    cy.intercept('GET', '**/api/routes*').as('getRoutes');
    cy.intercept('GET', '**/api/routes/*/stops').as('getStops');
    cy.intercept('PATCH', '**/api/stops/*/status').as('updateStopStatus');

    cy.visit('/');

    cy.get('input[type="email"], input:not([type="password"])')
      .first()
      .clear()
      .type('driver1@fleethub.nl');

    cy.get('input[type="password"]')
      .clear()
      .type('password123');

    cy.contains('button', /inloggen/i).click();

    cy.contains('button', /uitloggen/i, { timeout: 10000 }).should('be.visible');
    cy.wait('@getRoutes').its('response.statusCode').should('eq', 200);

    // Selecteer Route #104 en wacht tot de stops geladen zijn
    cy.contains(/Route #104/i, { timeout: 8000 }).should('be.visible').click();
    cy.wait('@getStops').its('response.statusCode').should('eq', 200);

    // Klik op 'Continue' (route is IN_PROGRESS) of 'Start Rit'
    cy.contains('button', /Continue|Start Rit/i, { timeout: 8000 }).should('be.visible').click();

    // Markeer de actieve stop als Delivered
    cy.contains('button', /^Delivered$|^Geleverd$/i, { timeout: 8000 }).first().should('be.visible').click();

    cy.wait('@updateStopStatus').its('response.statusCode').should('eq', 200);
  });

  it('E2E-COURIER-02: shows error alert on invalid credentials', () => {
    cy.visit('/');

    cy.get('input[type="email"], input:not([type="password"])')
      .first()
      .clear()
      .type('onbekend@fleethub.nl');

    cy.get('input[type="password"]')
      .clear()
      .type('foutWachtwoord');

    cy.contains('button', /inloggen/i).click();

    cy.contains(/ongeldig|onjuist|fout|mislukt|invalid|bad/i, { timeout: 8000 }).should('be.visible');
    cy.contains('button', /uitloggen/i).should('not.exist');
  });
});
