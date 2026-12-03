"use client";

import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { InputAdornment, TextField } from '@mui/material';

interface SearchInputProps {
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  className?: string;
}

const SearchInput: React.FC<SearchInputProps> = ({ 
  placeholder = "Search...", 
  value: localValue, 
  onChange, 
  onSearch,
  className = "" 
}) => {
  const [inputValue, setInputValue] = useState('');
  const value = localValue ?? inputValue;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    
    setInputValue(newValue);
    
    if (onChange) {
      onChange(newValue);
    }
    
    if (onSearch) {
      onSearch(newValue);
    }
  };

  return (
    <TextField
      type="search"
      size="small"
      fullWidth
      className={className}
      placeholder={placeholder}
      value={value}
      onChange={handleInputChange}
      slotProps={{
        htmlInput: { 'aria-label': placeholder },
        input: {
          startAdornment: <InputAdornment position="start"><Search size={18} aria-hidden="true" /></InputAdornment>,
        },
      }}
      sx={{
        '& .MuiOutlinedInput-root': {
          height: 44,
          borderRadius: '12px',
          backgroundColor: 'background.paper',
          color: 'text.primary',
          '& .MuiOutlinedInput-notchedOutline, &:hover:not(.Mui-focused) .MuiOutlinedInput-notchedOutline': {
            borderColor: 'divider',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#f05742',
            borderWidth: 1,
          },
        },
        '& .MuiInputBase-input': { fontSize: 12, '&:focus-visible': { outline: 'none' } },
        '& .MuiInputAdornment-root': { color: 'text.secondary' },
      }}
    />
  );
};

export default SearchInput;
