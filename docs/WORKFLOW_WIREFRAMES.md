# M139 · Interactive workflow wireframes

Download [CampusConnect-M139.html](wireframes/CampusConnect-M139.html) and open it in a browser. The file runs offline with fictional data. Choose a workflow and scenario, then submit the form. Restart resets that scenario.

| Scenario | Student registration | Administrator faculty approval |
|---|---|---|
| Successful submission | Receive a private demo receipt for the last seat. | Enter an evidence reference, a review note and an independent verification attestation. Submit to see the role decision. |
| Conflicting update | See the full event after another student claims the seat. | See that another administrator already reviewed the applicant. |
| Temporary service failure | Retry the pending submission and receive one confirmation. | Retry verification with the entered evidence retained. |

The scenario selector is a design-review control. Real authorization, concurrency handling and audit writes belong to the [event](../backend/src/routes/events.js) and [governance](../backend/src/routes/governance.js) endpoints.
