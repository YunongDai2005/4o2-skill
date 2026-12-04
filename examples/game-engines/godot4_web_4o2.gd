extends Node

signal completed(result: Dictionary)

var _pending := false
var _callback: JavaScriptObject


func ask(question: String) -> void:
	if _pending or question.strip_edges().is_empty():
		return
	if not OS.has_feature("web"):
		completed.emit({"ok": false, "code": "web_only"})
		return
	var window := JavaScriptBridge.get_interface("window")
	if window == null or window.run4O2 == null:
		completed.emit({"ok": false, "code": "bridge_unavailable"})
		return
	_pending = true
	_callback = JavaScriptBridge.create_callback(_on_result)
	window.run4O2(question, _callback)


func _on_result(args: Array) -> void:
	_pending = false
	var result: Dictionary = JSON.parse_string(args[0])
	completed.emit(result)
