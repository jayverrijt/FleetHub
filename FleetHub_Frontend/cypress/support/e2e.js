beforeEach(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
});

Cypress.Commands.add('login', (email, password) => {
    cy.intercept('POST', '**/api/auth/login').as('loginRequest');
    cy.visit('/');

    cy.get('input#login-email, input[type="email"]')
        .should('be.visible')
        .clear()
        .type(email);

    cy.get('input#login-password, input[type="password"]')
        .should('be.visible')
        .clear()
        .type(password);

    cy.contains('button', /inloggen/i).click();
});

Cypress.Commands.add('loginAsCourier', () => {
    cy.login('driver1@fleethub.nl', 'password123');
    cy.wait('@loginRequest').its('response.statusCode').should('eq', 200);
    cy.contains('Centraal Vloot- & Bezorgplatform').should('not.exist');
    cy.contains('button', /uitloggen/i, { timeout: 10000 }).should('be.visible');
});

Cypress.Commands.add('loginAsDispatcher', () => {
    cy.login('dispatcher@fleethub.nl', 'password123');
    cy.wait('@loginRequest').its('response.statusCode').should('eq', 200);
    cy.contains('Centraal Vloot- & Bezorgplatform').should('not.exist');
    cy.contains('button', /uitloggen/i, { timeout: 10000 }).should('be.visible');
});