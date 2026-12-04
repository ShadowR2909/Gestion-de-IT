Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\Users\Rosario\Desktop\it\Gestion-de-IT\backend"
WshShell.Run """C:\Users\Rosario\Desktop\it\Gestion-de-IT\backend\venv\Scripts\pythonw.exe"" desktop.py", 0, False