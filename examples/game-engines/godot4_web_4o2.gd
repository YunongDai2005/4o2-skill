extends Node

signal completed(result: Dictionary)

var _pending := false
var _callback: JavaScriptObject


func ask(cue: String) -> void:
	if cue.strip_edges().is_empty() or cue.length() > 512:
		completed.emit({"ok": false})
		return
	var window := _begin("run4O2")
	if window != null:
		window.run4O2(cue, _callback)


func _begin(method: String) -> JavaScriptObject:
	if _pending:
		return null
	if not OS.has_feature("web"):
		completed.emit({"ok": false, "code": "web_only"})
		return null
	var window := JavaScriptBridge.get_interface("window")
	if window == null or window[method] == null:
		completed.emit({"ok": false, "code": "bridge_unavailable"})
		return null
	_pending = true
	_callback = JavaScriptBridge.create_callback(_on_result)
	return window


func _on_result(args: Array) -> void:
	_pending = false
	var result: Dictionary = JSON.parse_string(args[0])
	completed.emit(result)
