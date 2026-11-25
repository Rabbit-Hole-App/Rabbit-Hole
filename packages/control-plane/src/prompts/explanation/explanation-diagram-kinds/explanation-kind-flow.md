{% block clause %}
flow for a process with decisions (nodes [{id,label,role:"process"|"decision"|"outcome"|"fork"|"merge"}], edges [{from,to,label?}], optional highlightPath [node ids] for a traced worked case: one connected acyclic graph with exactly one start node; a decision has two or three outgoing edges with distinct short labels such as Yes and No, each to its own node, and a failed check ends in its own outcome; a process has one outgoing edge, an outcome has none; {% when cycle relationship %}use cycle or relationship for a loop; {% endwhen %}a fork starts parallel paths and a merge joins them); node labels are actions, verb first; a decision's label is a question; an outcome states the result; each branch of a decision must lead to the outcome that follows from that answer, and the title names the operation the flow describes (lookup, insert)
{% endblock %}

{% block sentences %}
Concurrent preprocessing, ensembles and store branches use flow fork/merge roles, not decision diamonds.
Start action labels in a flow with verbs.
{% endblock %}
