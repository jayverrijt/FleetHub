describe('E2E: Dispatcher Fleet Dashboard & Session Flow', () => {
    it('E2E-DISP-01: logs in as dispatcher, loads fleet positions, and renders live map', () => {
        cy.intercept('GET', '**/api/fleet/positions').as('getFleetPositions');

        cy.loginAsDispatcher();

        // Verifieer dat de initiële vlootdata uit de backend wordt opgehaald
        cy.wait('@getFleetPositions').its('response.statusCode').should('eq', 200);

        // Verifieer dat het dispatcher-dashboard en de Leaflet-kaart zichtbaar zijn
        cy.contains(/dispatcher|vloot|voertuigen|tim de planner/i, { timeout: 10000 })
            .should('be.visible');
        cy.get('.leaflet-container', { timeout: 10000 }).should('be.visible');
    });

    it('E2E-DISP-02: logs out cleanly and returns to the public portal', () => {
        cy.intercept('POST', '**/api/auth/logout').as('logoutRequest');

        cy.loginAsDispatcher();

        cy.contains('button', /uitloggen/i).click();
        cy.wait('@logoutRequest').its('response.statusCode').should('eq', 200);

        // Verifieer dat de gebruiker terugkeert naar het start-/inlogscherm
        cy.contains('Centraal Vloot- & Bezorgplatform', { timeout: 8000 }).should('be.visible');
    });
});