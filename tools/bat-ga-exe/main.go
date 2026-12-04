// Ném Vòng Bắt Gà cho Windows: một file .exe chứa sẵn toàn bộ game, chạy không cần mạng.
// Chương trình mở một máy chủ nhỏ chỉ trong máy (127.0.0.1) rồi mở game trong cửa sổ ứng dụng
// toàn màn hình của Microsoft Edge (có sẵn trên Windows 10/11) hoặc Google Chrome.
// Đóng cửa sổ game là chương trình tự tắt.
package main

import (
	"embed"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
	"unsafe"
)

//go:embed game
var gameFiles embed.FS

// cổng cố định để kỷ lục (trình duyệt lưu theo địa chỉ) không bị mất giữa các lần chơi
const port = "47321"

func messageBox(text string) {
	user32 := syscall.NewLazyDLL("user32.dll")
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString("Ném Vòng Bắt Gà")
	user32.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x40)
}

func findBrowser() string {
	var list []string
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
		base := os.Getenv(env)
		if base == "" {
			continue
		}
		list = append(list,
			filepath.Join(base, `Microsoft\Edge\Application\msedge.exe`),
			filepath.Join(base, `Google\Chrome\Application\chrome.exe`))
	}
	for _, p := range list {
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	return ""
}

func openGame(url, profile string) *exec.Cmd {
	browser := findBrowser()
	if browser == "" {
		return nil
	}
	cmd := exec.Command(browser,
		"--app="+url,
		"--user-data-dir="+profile,
		"--start-fullscreen",
		"--no-first-run",
		"--no-default-browser-check",
		"--autoplay-policy=no-user-gesture-required")
	if cmd.Start() != nil {
		return nil
	}
	return cmd
}

// trình duyệt giữ file "lockfile" trong hồ sơ khi đang mở; chỉ thử mở để kiểm tra, không xoá
func browserRunning(lock string) bool {
	p, err := syscall.UTF16PtrFromString(lock)
	if err != nil {
		return false
	}
	h, err := syscall.CreateFile(p, syscall.GENERIC_READ, 0, nil, syscall.OPEN_EXISTING, syscall.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		// không có file thì trình duyệt đã tắt; bị khoá thì còn đang chạy
		_, statErr := os.Stat(lock)
		return statErr == nil
	}
	syscall.CloseHandle(h)
	return false
}

func main() {
	url := "http://127.0.0.1:" + port + "/"
	profile := filepath.Join(os.Getenv("LocalAppData"), "BatGa", "profile")
	os.MkdirAll(profile, 0o755)

	ln, err := net.Listen("tcp", "127.0.0.1:"+port)
	if err != nil {
		// game đang chạy rồi: chỉ mở thêm cửa sổ
		openGame(url, profile)
		return
	}
	sub, _ := fs.Sub(gameFiles, "game")
	files := http.FileServer(http.FS(sub))
	go http.Serve(ln, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		files.ServeHTTP(w, r)
	}))

	cmd := openGame(url, profile)
	if cmd == nil {
		// không có Edge/Chrome: mở bằng trình duyệt mặc định
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
		messageBox("Game đang mở trong trình duyệt.\nChơi xong, bấm OK để tắt game.")
		return
	}
	cmd.Wait()
	// trình duyệt có thể chuyển cửa sổ sang tiến trình khác: chờ tới khi cửa sổ game đóng hẳn
	lock := filepath.Join(profile, "lockfile")
	time.Sleep(3 * time.Second)
	for browserRunning(lock) {
		time.Sleep(2 * time.Second)
	}
}
