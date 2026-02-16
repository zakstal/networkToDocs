export const rootUrlTemplate = `
{{#rootUrls}}
const std::string {{name}} = "{{{url}}}"
{{/rootUrls}}
`

export const withoutParams = `
// See README for request response examples.
void {{name}}(Document* {{name}}Res) {
  {{#headerName}}
  Loki::AssocVector<std::string, std::string> {{.}}Local = get{{.}}();
  {{/headerName}}

  std::string url = {{{url}}};
  sendJson(url, "{{method}}", {{name}}Res{{#headerName}}, &{{.}}Local{{/headerName}});
}
`

export const withParams = `
// See README for request response examples.
void {{name}}(Document* {{name}}Res, {{argsStr}}) {
  {{#headerName}}
  Loki::AssocVector<std::string, std::string> {{.}}Local = get{{.}}();
  {{/headerName}}

  {{#bodyRaw}}
  /*
  Raw body
  {{.}};
  */
  {{/bodyRaw}}
  {{#isBody}}
  std::string body =
  {{#body}}
  "{{{.}}}"
  {{/body}}
  {{/isBody}}

  {{#isQueryValues}}
  QueryParams queryParams;
  {{#queryValues}}
  queryParams.add{{type}}("{{value}}", {{value}});
  {{/queryValues}}
  {{/isQueryValues}}

  std::string url = {{{url}}}{{#isQueryValues}} + queryParams.getQuery();{{/isQueryValues}}{{^isQueryValues}};{{/isQueryValues}}
  sendJson(url, "{{method}}", {{name}}Res{{#headerName}}, &{{.}}Local{{/headerName}}{{#isBody}}, body{{/isBody}});
}
`

export const createHeader = `
// This is for the following functions...
// {{#headerMembers}}{{.}}{{/headerMembers}}
Loki::AssocVector<std::string, std::string> get{{name}}() {
    Loki::AssocVector<std::string, std::string> {{name}};
    {{#headers}}
    {{name}}["{{key}}"] = "{{{value}}}";
    {{/headers}}

    return {{name}};
}
`

export const finalApiCallOutput = `
#include "loki-associative-vector.h"
#include "utils/QueryParams.h"

using namespace std;

{{{urlStr}}}

{{#headers}}
{{{.}}}

{{/headers}}

{{{apiCalls}}}
`

export const apiDoc = `
## \`{{name}}\` {{method}}

*Example request:*

\`\`\`
{{{url}}}
\`\`\`

*Query params:*

{{#queryParams}}
\`\`\`
  {{{.}}}
\`\`\`
{{/queryParams}}
{{^queryParams}}
No query params body
{{/queryParams}}
{{#queryParamInputOptions}}
\`\`\`
  {{{.}}}
\`\`\`
{{/queryParamInputOptions}}

*Request headers:*

{{#reqHeaders}}
\`\`\`
  {{{.}}}
\`\`\`
{{/reqHeaders}}
{{^reqHeaders}}
No request headers
{{/reqHeaders}}

*Request example:*

{{#request}}
\`\`\`
  {{{.}}}
\`\`\`
{{/request}}
{{^request}}
No request body
{{/request}}

*Response example:*

{{#response}}
\`\`\`
  {{{.}}}
\`\`\`
{{/response}}
{{^response}}
No response body
{{/response}}
`