{{ define "main" -}}
{{- $p := hugo.Data.profile -}}
# {{ $p.name }}

{{ $p.headline }}
{{ with $p.pillars }}
{{ delimit . " · " }}
{{ end -}}
{{ range $p.summary }}
{{ . }}
{{ end }}
Calling at: {{ delimit $p.calling_at ", " }}

## Experience spotlight
{{- $cases := where (where site.RegularPages "Section" "experience") "Params.publish" true }}
{{- range $cases.ByWeight }}
- [{{ .Title }}]({{ .Permalink }}){{ if eq .Params.kind "thought" }} (Insights and thoughts){{ with .Params.summary }}: {{ . }}{{ end }}{{ else }}{{ with .Params.attribution }} ({{ . }}){{ end }}{{ with .Params.role_line }}: {{ . }}{{ end }}{{ end }}
{{- else }}
No spotlights are published yet.
{{- end }}

[See all experience]({{ "experience/" | absURL }})
{{- end }}
