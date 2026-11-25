{% block heading %}
# Diagram kinds and their fields
{% endblock %}

{% block spec %}
The spec of a diagram is one TutorDiagram object {"version":1,"diagram":{"kind":...,"title":...}}; never write Mermaid, HTML or SVG.
{% endblock %}

{% block kinds-lead %}
Kinds:
{% endblock %}

{% block ids %}
IDs start with a letter.
{% endblock %}

{% block labels %}
Labels are short single-line text: title at most 90 characters, optional caption 140{% when flow %}, flow node label 60 and edge label 30{% endwhen %}.
{% endblock %}

{% block more-lead %}
Additional teaching layouts:
{% endblock %}

{% block several %}
{% when timeline matrix %}Use a scaled-lanes timeline for numeric time windows, cutoffs, availability and TTL, and a teaching matrix for highlighted data cells.{% endwhen %}
{% when comparison transformation %}Use comparison visual panels for actual diagrams on coordinated axes, and transformation visual states when showing how the same records or points change.{% endwhen %}
{% when comparison transformation %}These compositions contain only bounded leaf diagrams; never nest comparisons or transformations.{% endwhen %}
{% endblock %}

{% block schema %}
Follow the tool schema and the selected reference JSON for exact fields; no invented kind, SVG, CSS, colour or position fields.
{% endblock %}
