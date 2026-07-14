import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const CANDIDATE_CREATE_REQUIRED_FIELDS = [
  'name',
  'email',
  'contact',
  'experience',
  'file',
] as const;

const candidateRequiredFieldCss = CANDIDATE_CREATE_REQUIRED_FIELDS.map(
  (field) => `
.swagger-ui .opblock-post[data-path="/api/v1/job-portal/candidates"] tr.parameters[data-property-name="${field}"] .parameter__name,
.swagger-ui #operations-job-portal-CandidateController_create tr.parameters[data-property-name="${field}"] .parameter__name {
  font-weight: 700;
}
.swagger-ui .opblock-post[data-path="/api/v1/job-portal/candidates"] tr.parameters[data-property-name="${field}"] .parameter__name::after,
.swagger-ui #operations-job-portal-CandidateController_create tr.parameters[data-property-name="${field}"] .parameter__name::after,
html.dark-mode .swagger-ui .opblock-post[data-path="/api/v1/job-portal/candidates"] tr.parameters[data-property-name="${field}"] .parameter__name::after,
html.dark-mode .swagger-ui #operations-job-portal-CandidateController_create tr.parameters[data-property-name="${field}"] .parameter__name::after {
  color: rgba(255, 0, 0, 0.6);
  content: "required";
  font-size: 10px;
  padding: 5px;
  position: relative;
  top: -6px;
}
html.dark-mode .swagger-ui .opblock-post[data-path="/api/v1/job-portal/candidates"] tr.parameters[data-property-name="${field}"] .parameter__name::after,
html.dark-mode .swagger-ui #operations-job-portal-CandidateController_create tr.parameters[data-property-name="${field}"] .parameter__name::after {
  color: #ff5f5f;
}`,
).join('\n');

const SWAGGER_CUSTOM_CSS = `
  .swagger-ui .parameter__empty_value_toggle {
    display: none !important;
  }
  ${candidateRequiredFieldCss}
`;

const SWAGGER_CUSTOM_JS = `
(function () {
  var REQUIRED = ${JSON.stringify([...CANDIDATE_CREATE_REQUIRED_FIELDS])};

  function findCandidateCreateOperation() {
    return (
      document.getElementById('operations-job-portal-CandidateController_create') ||
      document.querySelector('.opblock-post[data-path="/api/v1/job-portal/candidates"]')
    );
  }

  function markCandidateRequiredFields() {
    var operation = findCandidateCreateOperation();
    if (!operation) {
      return;
    }

    operation.querySelectorAll('tr.parameters[data-property-name]').forEach(function (row) {
      var field = row.getAttribute('data-property-name');
      var nameEl = row.querySelector('.parameter__name');
      if (!field || !nameEl) {
        return;
      }

      if (REQUIRED.indexOf(field) !== -1) {
        nameEl.classList.add('required');
      } else {
        nameEl.classList.remove('required');
      }
    });
  }

  var observer = new MutationObserver(markCandidateRequiredFields);
  observer.observe(document.body, { childList: true, subtree: true });
  markCandidateRequiredFields();
})();
`;

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('HRMS API')
    .setDescription('Human Resource Management System API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    customCss: SWAGGER_CUSTOM_CSS,
    customJsStr: SWAGGER_CUSTOM_JS,
  });
}
