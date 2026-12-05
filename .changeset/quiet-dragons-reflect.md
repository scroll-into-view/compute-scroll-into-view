---
'compute-scroll-into-view': patch
---

Leave scroll positions unchanged when the target has no layout box, such as a `display: none` element or an element inside a hidden ancestor.

Selection and custom middleware can still provide a replacement target box for elements such as `display: contents`.
