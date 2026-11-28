{{ define "main" -}}
# {{ .Title }}
{{ with .RawContent }}
{{ . | strings.TrimSpace }}
{{- end }}
{{- end }}
