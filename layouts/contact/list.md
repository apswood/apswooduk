{{ define "main" -}}
{{- $p := hugo.Data.profile -}}
# {{ .Title }}

The best way to reach me is LinkedIn.

Open to permanent leadership roles in managed services, service delivery and technical operations, London or hybrid.

- LinkedIn: {{ $p.links.linkedin }}
{{- end }}
