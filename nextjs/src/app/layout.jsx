import "./globals.css";

export const metadata = {
  title: "كنيسة العذراء مريم والبابا كيرلس السادس – باغخان",
  description: "خدمة الشباب – إيمان يجمعنا، ومحبة تكبر بينا.",
  applicationName: "شبابنا"
};

export const viewport = {
  themeColor: "#080b16",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
