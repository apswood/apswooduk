{{- block "main" . }}{{ end }}

---
Source: {{ .Permalink }}
Last reviewed: {{ time.AsTime hugo.Data.profile.last_reviewed | time.Format "2 January 2006" }}
Site: [Home]({{ site.BaseURL }}) | [About]({{ "about/" | absURL }}) | [Experience]({{ "experience/" | absURL }}) | [Approach]({{ "approach/" | absURL }}) | [CV]({{ "cv/" | absURL }}) | [Contact]({{ "contact/" | absURL }})
