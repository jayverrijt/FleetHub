describe('E2E: Public Customer Track & Trace Portal', () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
  });

  it('E2E-TRACK-01: tracks an existing order without login (Happy Flow)', () => {
    cy.intercept('GET', '**/api/tracking/ORD-1001').as('trackOrder');
    cy.visit('/');

    // Klik op de "Track & Trace" knop in de header
    cy.contains('button', 'Track & Trace', { timeout: 8000 })
        .should('be.visible')
        .click();

    // Verifieer dat de Track & Trace koptekst en het zoekveld zichtbaar zijn
    cy.contains('Track & Trace', { timeout: 8000 }).should('be.visible');
    cy.get('input[type="text"]')
        .should('be.visible')
        .clear()
        .type('ORD-1001');

    cy.contains('button', /zoek/i).click();

    // Valideer HTTP 200 OK en publieke ordergegevens
    cy.wait('@trackOrder').its('response.statusCode').should('eq', 200);
    cy.contains(/ORD-1001|Rachelsmolen|Eindhoven/i, { timeout: 8000 }).should('be.visible');
  });

  it('E2E-TRACK-02: displays clear error message for unknown order number (404 Flow)', () => {
    cy.intercept('GET', '**/api/tracking/ORD-ONBEKEND-999').as('trackUnknown');
    cy.visit('/');

    // Open het Track & Trace scherm
    cy.contains('button', 'Track & Trace', { timeout: 8000 })
        .should('be.visible')
        .click();

    cy.contains('Track & Trace', { timeout: 8000 }).should('be.visible');
    cy.get('input[type="text"]')
        .should('be.visible')
        .clear()
        .type('ORD-ONBEKEND-999');

    cy.contains('button', /zoek/i).click();

    // Valideer HTTP 404 en de foutmelding in de UI
    cy.wait('@trackUnknown').its('response.statusCode').should('eq', 404);
    cy.contains(/niet gevonden|not found|onbekend/i, { timeout: 8000 }).should('be.visible');
  });
});