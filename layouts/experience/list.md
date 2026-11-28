{{ define "main" -}}
{{- $pub := where .Pages "Params.publish" true -}}
{{- $cases := where $pub "Params.kind" "ne" "thought" -}}
{{- $thoughts := where $pub "Params.kind" "thought" -}}
# {{ .Title }}

## Roles
{{ range sort hugo.Data.experience "from" "desc" }}
{{- $id := urlize (printf "%s-%s" .from .title) }}
{{- $mine := where $cases "Params.roles" "intersect" (slice $id) }}
### {{ .title }}, {{ .org }} ({{ .from }} to {{ with .to }}{{ . }}{{ else }}present{{ end }})
{{- with $mine }}

Case {{ if gt (len .) 1 }}studies{{ else }}study{{ end }}: {{ range $i, $c := . }}{{ if $i }}, {{ end }}[{{ $c.Title }}]({{ $c.Permalink }}){{ end }}
{{- end }}
{{ if .publish_summary }}
{{ .summary }}
{{ end }}
{{- $caps := slice }}
{{- range .outcomes }}{{ if .publish }}
{{- range .capabilities }}{{ $caps = $caps | append . }}{{ end }}
- [{{ .attribution }}]{{ with .status }} ({{ . }}){{ end }} {{ .text }}
{{- end }}{{ end }}
{{- with where (.learnt | default slice) "publish" true }}

What I took away:
{{- range . }}
- {{ if eq .kind "skill" }}Skill{{ else }}Lesson{{ end }}: {{ .text }}
{{- end }}
{{- end }}
{{- with ($caps | uniq | sort) }}

Skills and platforms: {{ range $i, $c := . }}{{ if $i }}, {{ end }}{{ index hugo.Data.capabilities $c | default (humanize $c) }}{{ end }}
{{- end }}
{{ end }}
{{- with hugo.Data.education }}
### {{ .title }}, {{ .org }} ({{ .from }} to {{ .to }})

{{ .summary }}
{{ end }}
{{- with $cases }}
## Case studies

Case studies and technical projects across managed services and infrastructure.
{{ range .ByWeight }}
- [{{ .Title }}]({{ .Permalink }}){{ with .Params.attribution }} ({{ . }}){{ end }}{{ with .Params.role_line }}: {{ . }}{{ end }}
{{- end }}
{{ end }}
{{- with $thoughts }}
## Insights and thoughts

Notes on running managed services, from the operations side.
{{ range .ByWeight }}
- [{{ .Title }}]({{ .Permalink }}){{ with .Params.summary }}: {{ . }}{{ end }}
{{- end }}
{{ end }}
{{- end }}
