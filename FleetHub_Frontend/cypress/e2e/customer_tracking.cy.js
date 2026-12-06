describe('E2E: Public Customer Track & Trace Portal', () => {
  it('E2E-TRACK-01: tracks an existing order without login (Happy Flow)', () => {
    cy.intercept('GET', '**/api/tracking/ORD-1001').as('trackOrder');
    cy.visit('/');

    // Klik op een eventuele Track & Trace knop/tab (case-insensitive)
    cy.get('body').then(($body) => {
      const trackTrigger = $body
        .find('button, a, [role="tab"]')
        .filter((_, el) => /track|volg|pakket/i.test(el.innerText));
      if (trackTrigger.length > 0) {
        cy.wrap(trackTrigger.first()).click();
      }
    });

    // Zoek het invoerveld voor het ordernummer (elk zichtbaar niet-wachtwoord/niet-email inputveld)
    cy.get('input:not([type="password"]):not([type="email"]):not([type="file"])', { timeout: 8000 })
      .filter(':visible')
      .first()
      .clear()
      .type('ORD-1001');

    cy.contains('button', /zoek|volg|track|bekijk/i).click();

    cy.wait('@trackOrder').its('response.statusCode').should('eq', 200);
    cy.contains(/ORD-1001|Rachelsmolen|Eindhoven/i, { timeout: 8000 }).should('be.visible');
  });

  it('E2E-TRACK-02: displays clear error message for unknown order number (404 Flow)', () => {
    cy.intercept('GET', '**/api/tracking/ORD-ONBEKEND-999').as('trackUnknown');
    cy.visit('/');

    cy.get('body').then(($body) => {
      const trackTrigger = $body
        .find('button, a, [role="tab"]')
        .filter((_, el) => /track|volg|pakket/i.test(el.innerText));
      if (trackTrigger.length > 0) {
        cy.wrap(trackTrigger.first()).click();
      }
    });

    cy.get('input:not([type="password"]):not([type="email"]):not([type="file"])', { timeout: 8000 })
      .filter(':visible')
      .first()
      .clear()
      .type('ORD-ONBEKEND-999');

    cy.contains('button', /zoek|volg|track|bekijk/i).click();

    cy.wait('@trackUnknown').its('response.statusCode').should('eq', 404);
    cy.contains(/niet gevonden|not found|onbekend|bestaat niet/i, { timeout: 8000 }).should('be.visible');
  });
});
