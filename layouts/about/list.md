{{ define "main" -}}
{{- $p := hugo.Data.profile -}}
# {{ .Title }}
{{ range $p.about }}
{{ . }}
{{ end }}
{{ $p.beliefs }}
{{ with $p.leadership_philosophy }}
## Leadership philosophy
{{ range . }}
- {{ . }}
{{- end }}
{{ end }}
{{ with $p.progression }}
## Career progression

Moving from systems engineering through service desk management into senior technical leadership means I understand technology operations from the engineering level upwards.
{{ range . }}
- **{{ .stage }}:** {{ .detail }}
{{- end }}
{{ end }}
## Career in brief
{{ range hugo.Data.experience }}
- **{{ .title }}**, {{ .org }} ({{ substr .from 0 4 }} to {{ with .to }}{{ substr . 0 4 }}{{ else }}present{{ end }})
{{- end }}

[See the detail on the Experience page]({{ "experience/" | absURL }}), or read about my [approach]({{ "approach/" | absURL }}).

## Capabilities and technical expertise
{{ range $group := slice "Leadership" "Operations" "Commercial" "Technology" }}
{{- $items := where (where hugo.Data.skills "publish" true) "group" $group }}
{{- with $items }}
### {{ $group }}
{{ range . }}
- {{ .name }}
{{- end }}
{{ end }}
{{- end }}
## Certifications
{{ range hugo.Data.certifications }}{{ if .publish }}
- {{ .name }}, {{ .issuer }}{{ with .year }} {{ . }}{{ end }} ({{ .status }}){{ with .verify_url }} ([Verify]({{ . }})){{ end }}
{{- end }}{{ end }}
{{ with hugo.Data.education }}
## Education

**{{ .title }}**, {{ .org }}, {{ .from }} to {{ .to }}. {{ .project }}

{{ .alevels }}

Activities: {{ delimit .societies ", " }}.
{{ end }}
LinkedIn: {{ $p.links.linkedin }}
{{- end }}
