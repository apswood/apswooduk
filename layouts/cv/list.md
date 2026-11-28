{{ define "main" -}}
{{- $p := hugo.Data.profile -}}
# {{ $p.name }}

{{ $p.headline }}, {{ $p.location }}{{ with $p.clearance }} | {{ . }}{{ end }}
{{ with $p.pillars }}
{{ delimit . " · " }}
{{ end -}}
{{ range $p.summary }}
{{ . }}
{{ end }}
> This page is a summary. For my full, up to date CV, view my LinkedIn profile and message me to ask for the latest copy: {{ $p.links.linkedin }}

## Experience
{{ range hugo.Data.experience }}
### {{ .title }}, {{ .org }} ({{ .from }} to {{ with .to }}{{ . }}{{ else }}present{{ end }})
{{ if .publish_summary }}
{{ .summary }}
{{ end }}
{{- range .outcomes }}{{ if .publish }}
- [{{ .attribution }}]{{ with .status }} ({{ . }}){{ end }} {{ .text }}
{{- end }}{{ end }}
{{ end }}
## Certifications
{{ range hugo.Data.certifications }}{{ if .publish }}
- {{ .name }}, {{ .issuer }}{{ with .year }} ({{ . }}){{ end }}{{ if ne .status "held" }} ({{ .status }}){{ end }}{{ with .verify_url }} ([Verify]({{ . }})){{ end }}
{{- end }}{{ end }}
{{ with hugo.Data.education }}
## Education

**{{ .title }}**, {{ .org }} ({{ .from }} to {{ .to }})
{{- end }}
{{- end }}
