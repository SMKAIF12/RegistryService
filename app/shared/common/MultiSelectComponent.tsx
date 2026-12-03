import { 
  Box, 
  Checkbox, 
  IconButton, 
  InputAdornment, 
  ListItemText, 
  MenuItem, 
  OutlinedInput, 
  Select, 
  Typography 
} from "@mui/material";
import { useState, useEffect } from "react";
import { X } from "lucide-react"; 
import { CORAL } from "../../constants";
import { AppButton } from "@/app/shared/common/ActionButton";

// --- ADDED SAFEGUARD HELPER ---
// This ensures that legacy strings from the database are safely wrapped in an array
const safeArray = (val: any): string[] => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    if (typeof val === "string") return [val]; 
    return [String(val)];
};

export default function MultiSelectWithActions({
  value,
  onChange,
  options,
  placeholder = "Select options...",
  label,
}: Readonly<{
  value: string[];
  onChange: (val: string[]) => void;
  options: Record<string, string>;
  placeholder?: string;
  /** Accessible name. */
  label?: string;
}>) {
  const [isOpen, setIsOpen] = useState(false);
  // Protected initialization
  const [localValue, setLocalValue] = useState<string[]>(safeArray(value));

  useEffect(() => {
    if (!isOpen) {
      // Protected sync
      setLocalValue(safeArray(value));
    }
  }, [value, isOpen]);

  const handleOpen = () => {
    // Protected open
    setLocalValue(safeArray(value));
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  const handleOk = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(localValue);
    setIsOpen(false);
  };

  const handleCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(false);
  };

  const handleClearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLocalValue([]); 
    onChange([]);      
  };

  return (
    <Select
      multiple
      displayEmpty
      inputProps={label ? { "aria-label": label } : undefined}
      open={isOpen}
      onOpen={handleOpen}
      onClose={handleClose}
      value={localValue}
      onChange={(e) => {
        const val = e.target.value;
        setLocalValue(typeof val === "string" ? val.split(",") : val);
      }}
      input={<OutlinedInput />}
      endAdornment={
        localValue.length > 0 ? (
          <InputAdornment position="end" sx={{ position: "absolute", right: 28, zIndex: 2 }}>
            <IconButton
              size="small"
              aria-label={label ? `Clear ${label}` : "Clear"}
              onMouseDown={(e) => e.stopPropagation()} 
              onClick={handleClearAll}
              sx={{ 
                padding: 0.5, 
                color: "text.secondary", 
                "&:hover": { color: "error.main", backgroundColor: "transparent" } 
              }}
            >
              <X size={16} />
            </IconButton>
          </InputAdornment>
        ) : null
      }
      
      renderValue={(selected) => {
        // --- PROTECTED RENDER ---
        const selectedArray = safeArray(selected);
        
        if (selectedArray.length === 0) {
          return (
            <Typography sx={{ fontSize: "13px", color: "text.disabled" }}>
              {placeholder}
            </Typography>
          );
        }
        return (
          <Typography 
            sx={{ 
              fontSize: "13px", 
              color: "text.primary",
              overflow: "hidden",
              textOverflow: "ellipsis", 
              whiteSpace: "nowrap",
              pr: 3 
            }}
          >
            {selectedArray.map((v) => options[v] || v).join(", ")}
          </Typography>
        );
      }}
      MenuProps={{
        PaperProps: {
          sx: {
            maxHeight: 350,
          },
        },
      }}
    >
      {Object.entries(options).map(([val, label]) => (
        <MenuItem key={val} value={val}>
          <Checkbox 
            checked={localValue.indexOf(val) > -1} 
            size="small" 
            sx={{ p: 0.5, mr: 1, color: "divider", "&.Mui-checked": { color: CORAL } }} 
          />
          <ListItemText primary={label} primaryTypographyProps={{ fontSize: "13px" }} />
        </MenuItem>
      ))}
      
      <Box
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        sx={{
          display: "flex",
          justifyContent: "flex-end", 
          gap: 1,
          m: "4px -6px -6px",
          p: 1,
          borderTop: "1px solid",
          borderColor: "divider",
          position: "sticky",
          bottom: -6,
          bgcolor: "background.paper",
          zIndex: 2,
        }}
      >
        <AppButton variant="secondary" size="sm" onClick={handleCancel}>Cancel</AppButton>
        <AppButton variant="primary" size="sm" onClick={handleOk}>OK</AppButton>
      </Box>
    </Select>
  );
}