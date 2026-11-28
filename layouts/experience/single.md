{{ define "main" -}}
{{- $thought := eq .Params.kind "thought" -}}
# {{ .Title }}
{{ if $thought }}
{{ .Params.summary }}

*Insights and thoughts | {{ hugo.Data.profile.name }}*

{{ .RawContent | strings.TrimSpace }}
{{- else }}
*{{ .Params.attribution }}{{ with .Params.category }} | {{ . }}{{ end }} | {{ .Params.status }} | {{ .Params.sector }}*

{{ .Params.role_line }}

{{ .RawContent | strings.TrimSpace }}

**Lesson.** {{ .Params.lesson }}
{{- end }}
{{- end }}
