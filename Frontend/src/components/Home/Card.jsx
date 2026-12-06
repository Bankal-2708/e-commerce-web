import React from 'react';
import { ChevronRight } from 'lucide-react'; // Text arrow ki jagah proper icon

function Card({ title, desc, icon, dark, onClick }) {
  return (
    <button
      onClick={onClick}
      // 'w-full text-left' add kiya taaki button poora stretch ho aur text left-align rahe
      className={`w-full text-left flex items-center gap-4 p-4 rounded-2xl cursor-pointer transition-all outline-none focus:ring-2 focus:ring-black/20
        ${dark
          ? 'bg-black text-white hover:bg-gray-800'
          : 'bg-white text-gray-900 hover:bg-gray-50 border border-gray-200'
        }`}
    >
      
      <div
        className={`flex items-center justify-center w-12 h-12 rounded-xl shrink-0
          ${dark ? 'bg-white text-black' : 'bg-black text-white'}`}
      >
        {icon}
      </div>
      
      {/* min-w-0 add kiya taaki flex child shrink ho sake aur truncate kaam kare */}
      <div className="flex-1 min-w-0">
        <h4 className="font-semibold text-base truncate">{title}</h4>
        <p className={`text-sm mt-0.5 truncate ${dark ? 'text-gray-300' : 'text-gray-500'}`}>
          {desc}
        </p>
      </div>

      {/* Text arrow '›' ki jagah Lucide icon */}
      <ChevronRight className={`w-5 h-5 shrink-0 ${dark ? 'text-gray-400' : 'text-gray-400'}`} />
    </button>
  )
}

export default Card