import Link from "next/link";
import { Worker } from "@/lib/repositories";

interface WorkerCardProps {
  worker: Worker & {
    user: {
      name: string;
      email: string;
      phone: string | null;
      city: string | null;
      district: string | null;
    };
    distance?: number;
  };
}

export function WorkerCard({ worker }: WorkerCardProps) {
  return (
    <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900">{worker.user.name}</h3>
          <p className="text-sm text-gray-500 mt-1">{worker.user.email}</p>
          {worker.user.phone && (
            <p className="text-sm text-gray-500">{worker.user.phone}</p>
          )}
          {worker.user.city && (
            <p className="text-sm text-gray-500">
              {worker.user.city}
              {worker.user.district && `, ${worker.user.district}`}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-blue-600">
            UGX {worker.hourlyRate.toLocaleString()}/hr
          </p>
          {worker.distance !== undefined && (
            <p className="text-sm text-gray-500 mt-1">
              {worker.distance.toFixed(1)} km away
            </p>
          )}
        </div>
      </div>

      {worker.specialization && (
        <div className="mt-4">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
            {worker.specialization}
          </span>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center space-x-4 text-sm">
          {worker.verified && (
            <span className="text-green-600 font-medium">✓ Verified</span>
          )}
          {worker.hasUniform && (
            <span className="text-gray-600">👔 Uniform</span>
          )}
        </div>
        <Link
          href={`/workers/${worker.id}`}
          className="text-blue-600 hover:text-blue-700 text-sm font-medium"
        >
          View Profile →
        </Link>
      </div>
    </div>
  );
}
