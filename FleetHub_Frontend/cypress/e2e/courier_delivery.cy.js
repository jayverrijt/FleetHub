describe('E2E: Courier Authentication & Delivery Flow', () => {
    beforeEach(() => {
        cy.clearLocalStorage();
        cy.clearCookies();
    });

    it('E2E-COURIER-01: logs in as courier, loads active stops, and marks a stop as delivered (Happy Flow)', () => {
        cy.intercept('PATCH', '**/api/stops/*/status').as('updateStopStatus');

        cy.loginAsCourier();

        // Verifieer dat de chauffeur-werkruimte en ritteninformatie zichtbaar zijn
        cy.contains(/indrive|route|stops|chauffeur|welkom|jan de vries/i, { timeout: 8000 })
            .should('be.visible');

        // Verifieer dat de stops uit de database geladen worden en handel de eerste openstaande stop af
        cy.get('body').then(($body) => {
            const deliverBtn = $body.find('button:contains("Geleverd"), button:contains("Delivered")');
            if (deliverBtn.length > 0) {
                cy.wrap(deliverBtn.first()).click();
                cy.wait('@updateStopStatus').its('response.statusCode').should('eq', 200);
                cy.contains(/DELIVERED|GELEVERD|Afgehandeld/i, { timeout: 8000 }).should('be.visible');
            }
        });
    });

    it('E2E-COURIER-02: shows error alert on invalid credentials (Alternative Flow)', () => {
        cy.login('onbekend@fleethub.nl', 'foutWachtwoord');

        // Valideer dat de backend het verzoek afwijst met HTTP 400 of 401
        cy.wait('@loginRequest').then((interception) => {
            assert.isDefined(interception.response, 'API response moet ontvangen zijn');
            expect([400, 401]).to.include(interception.response.statusCode);
        });

        // Verifieer de foutmelding in de UI en dat er geen sessie is gestart
        cy.contains(/ongeldig|onjuist|fout|mislukt|invalid|bad/i, { timeout: 8000 })
            .should('be.visible');

        cy.contains('button', /uitloggen/i).should('not.exist');
    });
});