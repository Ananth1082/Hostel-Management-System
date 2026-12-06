import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";

// Styles
import "./QrStyles.css";

// Qr Scanner
import QrScanner from "qr-scanner";
import QrFrame from "./qr-frame.svg";
import { Toaster, toast } from "sonner";
import { Label } from "../ui/label";
import { Input } from "../ui/input";

interface RequestData {
  couponCode?: string;
  date: string;
  meal: string;
}

const QrReader = () => {
  // QR States
  const scanner = useRef<QrScanner>();
  const videoEl = useRef<HTMLVideoElement>(null);
  const qrBoxEl = useRef<HTMLDivElement>(null);
  const [qrOn, setQrOn] = useState<boolean>(true);
  const [msg, setMsg] = useState("");
  const [formData, setFormData] = useState({ date: "", meal: "" });
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };
  // Result
  const [scannedResult, setScannedResult] = useState<string | undefined>("");

  // Success
  const onScanSuccess = useCallback((result: QrScanner.ScanResult) => {
    // 🖨 Print the "result" to browser console.
    console.log(result);
    // ✅ Handle success.
    // 😎 You can do whatever you want with the scanned result.
    setScannedResult(result?.data);
  }, []);

  // Fail
  const onScanFail = useCallback((err: string | Error) => {
    // 🖨 Print the "err" to browser console.
    console.log(err);
  }, []);

  const sendData = useCallback(() => {
    const reqData: RequestData = {
      couponCode: scannedResult,
      date: formData.date,
      meal: formData.meal,
    };
    fetch("http://localhost:8080/mess/coupon/check", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(reqData),
    })
      .then((res) => {
        if (res.status == 201) {
          setMsg("Coupon is valid");
          toast.success("Coupon is valid", {
            action: {
              label: "Close",
              onClick: () => console.log("Done"),
            },
          });
        } else if (res.status == 301) {
          setMsg("Ticket is used");
          toast.warning("Used Ticket Error", {
            description: "Ticket used already",
            action: {
              label: "Close",
              onClick: () => console.log("Retry"),
            },
          });
        } else if (res.status == 401) {
          setMsg("Coupon not found");
          toast.warning("Coupon not found Error", {
            description: "Try rescanning the code",
            action: {
              label: "Close",
              onClick: () => console.log("Retry"),
            },
          });
        } else if (res.status == 501) {
          setMsg("Failed to check coupon");
          toast.warning("Server Error", {
            description: "Please try again later",
            action: {
              label: "Close",
              onClick: () => console.log("Retry"),
            },
          });
        }
      })
      .then((data) => {
        console.log("Success:", data);
      });
  }, [formData.date, formData.meal, scannedResult]);

  useEffect(() => {
      const video = videoEl.current;
      if (video && !scanner.current) {
      // 👉 Instantiate the QR Scanner
      scanner.current = new QrScanner(video, onScanSuccess, {
        onDecodeError: onScanFail,
        // 📷 This is the camera facing mode. In mobile devices, "environment" means back camera and "user" means front camera.
        preferredCamera: "environment",
        // 🖼 This will help us position our "QrFrame.svg" so that user can only scan when qr code is put in between our QrFrame.svg.
        highlightScanRegion: true,
        // 🔥 This will produce a yellow (default color) outline around the qr code that we scan, showing a proof that our qr-scanner is scanning that qr code.
        highlightCodeOutline: true,
        // 📦 A custom div which will pair with "highlightScanRegion" option above 👆. This gives us full control over our scan region.
        overlay: qrBoxEl?.current || undefined,
      });

      // 🚀 Start QR Scanner
      scanner?.current
        ?.start()
        .then(() => setQrOn(true))
        .catch((error: unknown) => {
          console.error("Could not start QR scanner:", error);
          setQrOn(false);
        });
    }

    return () => {
      scanner.current?.stop();
    };
  }, [onScanFail, onScanSuccess]);

  // ❌ If "camera" is not allowed in browser permissions, show an alert.
  useEffect(() => {
    if (!qrOn)
      alert(
        "Camera is blocked or not accessible. Please allow camera in your browser permissions and Reload."
      );
  }, [qrOn]);

  useEffect(() => {
    if (scannedResult) {
      sendData();
    }
  }, [scannedResult, sendData]);

  return (
    <>
      <div className="qr-reader ">
        {/* QR */}

        <video ref={videoEl}></video>
        <div ref={qrBoxEl} className="qr-box">
          <img
            src={QrFrame}
            alt="Qr Frame"
            width={256}
            height={256}
            className="qr-frame"
          />
        </div>

        {/* Show Data Result if scan is success */}
        {scannedResult && (
          <p
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              zIndex: 99999,
              color: "white",
            }}
          >
            Scanned Result: {scannedResult}
          </p>
        )}
        <h1>{msg}</h1>
        <Toaster position="top-left" />
      </div>
      <div>
        <div className="grid gap-2">
          <Label htmlFor="Date">Date</Label>
          <Input
            type="text"
            id="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="meal">meal</Label>
          <Input
            type="text"
            id="meal"
            name="meal"
            value={formData.meal}
            onChange={handleChange}
            required
          />
        </div>
      </div>
    </>
  );
};

export default QrReader;
