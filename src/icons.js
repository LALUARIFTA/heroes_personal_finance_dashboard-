import {
  AlertCircle, ArrowLeftRight, ArrowUpRight, BarChart3, Bell, Calendar,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign,
  Download, HelpCircle, Info, LayoutGrid, LogIn, LogOut, Menu, Moon,
  Pencil, PieChart, Plus, Repeat, Search, SearchX, Settings,
  SlidersHorizontal, Sun, Target, Trash2, Wallet, X, createIcons,
} from 'lucide';

const icons = {
  AlertCircle, ArrowLeftRight, ArrowUpRight, BarChart3, Bell, Calendar,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign,
  Download, HelpCircle, Info, LayoutGrid, LogIn, LogOut, Menu, Moon,
  Pencil, PieChart, Plus, Repeat, Search, SearchX, Settings,
  SlidersHorizontal, Sun, Target, Trash2, Wallet, X,
};

export function renderIcons() {
  createIcons({ icons });
}
