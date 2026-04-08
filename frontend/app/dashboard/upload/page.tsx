import { UploadZone } from "@/components/dashboard/UploadZone";
import { FileText, Shield, Zap } from "lucide-react";

export default function UploadPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload Statement</h1>
        <p className="text-sm text-gray-500 mt-1">
          Upload a PDF bank statement to get AI-powered spending analysis
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-6">
        <UploadZone />
      </div>

      {/* Feature hints */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { icon: Zap, title: "Fast Analysis", desc: "AI categorises transactions in seconds" },
          { icon: Shield, title: "Private & Secure", desc: "PDF deleted after processing" },
          { icon: FileText, title: "All SA Banks", desc: "FNB, ABSA, Standard Bank & more" },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="bg-white rounded-xl border border-gray-100 p-4 text-center">
            <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center mx-auto mb-2">
              <Icon className="w-4 h-4 text-violet-500" />
            </div>
            <p className="text-xs font-semibold text-gray-900">{title}</p>
            <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
