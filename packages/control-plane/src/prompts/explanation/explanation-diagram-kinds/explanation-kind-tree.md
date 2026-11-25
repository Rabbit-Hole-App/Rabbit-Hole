{% block clause %}
tree for a hierarchy (nodes [{id,label,parent?,side?}], exactly one node without a parent, no cycles, side only for the binary layout)
{% endblock %}

{% block sentences %}
For a binary tree use kind "tree" with layout "binary"; give each child its side.
Tree hierarchy, binary and dendrogram layouts are distinct: dendrogram heights are numerical merge distances; a family tree or folders are not automatically binary.
An operation on a binary tree or BST must show the structure itself{% when flow %}; an optional flow can explain additional steps but cannot replace it{% endwhen %}.
{% endblock %}
