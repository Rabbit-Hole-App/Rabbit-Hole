{% block clause %}
coordinate-plot for data on two axes (x and y {label,min,max,unit?} with min below max, series [{label,kind:"line"|"scatter",points:[{x,y}]}] 1-3 series, points inside the axes, a line needs two points); axes are the two quantities; a line series is the function sampled at 7-12 x values across the axis; mark the points the prose names with their exact values; for schedules and piecewise-constant values, a line series with two points at each change (the same x, the old and the new y) so it draws as steps; when the prose describes a path or trajectory, draw it as a line series with its points in order; {% when bar-chart %}if the x values are categories or indices (folds, classes, models, runs), use a bar-chart (grouped when comparing series), not a line; {% endwhen %}a line's x is a quantity that varies continuously (time, epochs, p, size); when the prose compares two behaviours (good fit vs overfit, train vs test, two schedules), the plot carries both as separate series, and the point the prose calls out is an annotated point; plot observed data once, as scatter; models are lines only, never redraw the data as a second series
{% endblock %}

{% block sentences %}
Use coordinate-plot for regression, decision boundaries, distances, loss, uncertainty and distributions on axes; its supported annotations are data coordinates, never pixels.
{% endblock %}
