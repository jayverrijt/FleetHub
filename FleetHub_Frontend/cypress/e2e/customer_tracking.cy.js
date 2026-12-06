describe('E2E: Public Customer Track & Trace Portal', () => {
    it('E2E-TRACK-01: tracks an existing order without login (Happy Flow)', () => {
        cy.intercept('GET', '**/api/tracking/ORD-1001').as('trackOrder');
        cy.visit('/');

        // Open het publieke Track & Trace scherm indien nodig
        cy.get('body').then(($body) => {
            const trackTab = $body.find('button:contains("Track & Trace")');
            if (trackTab.length > 0) {
                cy.wrap(trackTab.first()).click();
            }
        });

        // Voer een bestaand ordernummer uit de seed-database in
        cy.get('input[placeholder*="ORD"], input[type="text"]')
            .first()
            .should('be.visible')
            .clear()
            .type('ORD-1001');

        cy.contains('button', /zoek|volg|track/i).click();

        // Valideer HTTP 200 OK en publieke klantgegevens (zonder interne driver/route ID's)
        cy.wait('@trackOrder').its('response.statusCode').should('eq', 200);
        cy.contains(/ORD-1001|Rachelsmolen|Eindhoven/i, { timeout: 8000 }).should('be.visible');
    });

    it('E2E-TRACK-02: displays clear error message for unknown order number (404 Flow)', () => {
        cy.intercept('GET', '**/api/tracking/ORD-ONBEKEND-999').as('trackUnknown');
        cy.visit('/');

        cy.get('body').then(($body) => {
            const trackTab = $body.find('button:contains("Track & Trace")');
            if (trackTab.length > 0) {
                cy.wrap(trackTab.first()).click();
            }
        });

        cy.get('input[placeholder*="ORD"], input[type="text"]')
            .first()
            .should('be.visible')
            .clear()
            .type('ORD-ONBEKEND-999');

        cy.contains('button', /zoek|volg|track/i).click();

        cy.wait('@trackUnknown').its('response.statusCode').should('eq', 404);
        cy.contains(/niet gevonden|not found|onbekend/i, { timeout: 8000 }).should('be.visible');
    });
});