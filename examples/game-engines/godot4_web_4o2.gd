# See examples/game-engines/README.md for the HTML shell and browser setup.
# Set one public taskId in the shell with O4O2.connect(taskId). Use your own task.
# Never share private management credentials, owner tokens or Run Keys.
# Test offline with a blank ID, then block the SDK and replay two choices.
# On ok=false, show the written fallback for that choice and advance once.

extends Node

signal completed(result: Dictionary)

var _pending := false
var _callback: JavaScriptObject


func ask(question: String, auto_authorize: bool = false) -> void:
	if question.strip_edges().is_empty():
		return
	var window := _begin("run4O2")
	if window != null:
		window.run4O2(question, _callback, auto_authorize)


func connect_4o2() -> void:
	var window := _begin("connect4O2")
	if window != null:
		window.connect4O2(_callback)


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
