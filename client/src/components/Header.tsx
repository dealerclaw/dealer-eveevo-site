import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { PreApprovalPill, useFinanceHref } from "@/components/eveevo/FinanceLight";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Car, Heart, Search, User, LogOut, Settings, FileText, Menu, Shield, Store } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export default function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  const [, navigate] = useLocation();
  const financeHref = useFinanceHref();

  const handleLogout = () => {
    logout();
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[#12130e]/95 text-white/75 shadow-[0_8px_30px_-20px_rgba(0,0,0,.6)] backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center">
          <img 
            src="/eveevo-wordmark-green.png"
            alt="EVEEVO"
            className="h-7 w-auto"
          />
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-6">
          <NavigationMenu>
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuLink asChild>
                  <Link href="/browse" className="inline-flex h-10 w-max items-center justify-center rounded-md bg-transparent px-4 py-2 text-[15px] font-normal text-white/75 transition-colors hover:text-white focus:text-white focus:outline-none">
                    Electric Cars
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink asChild>
                  <Link href="/browse?fuelType=Hybrid" className="inline-flex h-10 w-max items-center justify-center rounded-md bg-transparent px-4 py-2 text-[15px] font-normal text-white/75 transition-colors hover:text-white focus:text-white focus:outline-none">
                    Hybrid Cars
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink asChild>
                  <Link href="/dealerclaw-cars" className="inline-flex h-10 w-max items-center justify-center rounded-md bg-transparent px-4 py-2 text-[15px] font-normal text-white/75 transition-colors hover:text-white focus:text-white focus:outline-none">
                    Petrol &amp; Diesel
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink asChild>
                  <Link href={financeHref} className="inline-flex h-10 w-max items-center justify-center rounded-md bg-transparent px-4 py-2 text-[15px] font-normal text-white/75 transition-colors hover:text-white focus:text-white focus:outline-none">
                    Finance
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink asChild>
                  <Link href="/for-dealers" className="inline-flex h-10 w-max items-center justify-center rounded-md bg-transparent px-4 py-2 text-[15px] font-normal text-white/75 transition-colors hover:text-white focus:text-white focus:outline-none">
                    For Dealers
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </nav>

        {/* Right side - Auth & Actions */}
        <div className="flex items-center space-x-4">
          {isAuthenticated ? (
            <>
              <PreApprovalPill className="px-2.5 text-xs sm:px-3 sm:text-sm" />
              <Button variant="ghost" size="icon" asChild className="hidden md:inline-flex text-white/75 hover:bg-white/10 hover:text-white">
                <Link href="/favorites">
                  <Heart className="h-5 w-5" />
                </Link>
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                    <Avatar>
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {user?.name?.charAt(0).toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{user?.name}</p>
                      <p className="text-xs leading-none text-muted-foreground">
                        {user?.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/account')}>
                    <User className="mr-2 h-4 w-4" />
                    <span>My Account</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/my-finance')}>
                    <FileText className="mr-2 h-4 w-4" />
                    <span>My Finance</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/reservations')}>
                    <FileText className="mr-2 h-4 w-4" />
                    <span>My Reservations</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/favorites')}>
                    <Heart className="mr-2 h-4 w-4" />
                    <span>Favorites</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/account/settings')}>
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                  </DropdownMenuItem>
                  {user?.role === 'admin' && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => navigate('/admin/applications')}>
                        <Shield className="mr-2 h-4 w-4" />
                        <span>Admin: Applications</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => navigate('/admin/dealers')}>
                        <Store className="mr-2 h-4 w-4" />
                        <span>Admin: Dealers</span>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
            <PreApprovalPill className="px-2.5 text-xs md:hidden" />
            <div className="hidden md:flex items-center gap-2">
              <Button variant="ghost" asChild className="text-white/75 hover:bg-white/10 hover:text-white">
                <Link href="/sign-in">Sign In</Link>
              </Button>
              <PreApprovalPill className="hidden lg:inline-flex" />
              <Button asChild className="rounded-xl bg-[#9bcb90] text-[#12130e] hover:bg-[#b4dca9]">
                <Link href="/sign-up">Sign Up</Link>
              </Button>
            </div>
            </>
          )}

          {/* Mobile menu */}
          <Sheet>
            <SheetTrigger asChild className="md:hidden">
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
              <SheetContent side="right">
              <nav className="flex flex-col space-y-4 mt-8">
                <PreApprovalPill className="self-start text-base" />
                <Link href="/browse" className="text-lg font-medium hover:text-primary">
                  Electric Cars
                </Link>
                <Link href="/browse?fuelType=Hybrid" className="text-lg font-medium hover:text-primary">
                  Hybrid Cars
                </Link>
                <Link href="/dealerclaw-cars" className="text-lg font-medium hover:text-primary">
                  Petrol &amp; Diesel
                </Link>
                <Link href="/for-dealers" className="text-lg font-medium hover:text-primary">
                  For Dealers
                </Link>
                <Link href={financeHref} className="text-lg font-medium hover:text-primary">
                  Finance
                </Link>
                <Link href="/compare" className="text-lg font-medium hover:text-primary">
                  Compare
                </Link>
                {isAuthenticated && (
                  <Link href="/my-finance" className="text-lg font-medium hover:text-primary">
                    My Finance
                  </Link>
                )}
                {!isAuthenticated && (
                  <>
                    <hr className="my-2" />
                    <Link href="/sign-in" className="text-lg font-medium hover:text-primary">
                      Sign In
                    </Link>
                    <Link href="/sign-up" className="text-lg font-medium text-primary">
                      Sign Up
                    </Link>
                  </>
                )}
                {isAuthenticated && (
                  <>
                    <hr className="my-4" />
                    <Link href="/account" className="text-lg font-medium hover:text-primary">
                      My Account
                    </Link>
                    <Link href="/reservations" className="text-lg font-medium hover:text-primary">
                      My Reservations
                    </Link>
                    <Link href="/favorites" className="text-lg font-medium hover:text-primary">
                      Favorites
                    </Link>
                    {user?.role === 'admin' && (
                      <>
                        <hr className="my-4" />
                        <Link href="/admin/applications" className="text-lg font-medium hover:text-primary flex items-center gap-2">
                          <Shield className="w-5 h-5" />
                          Admin: Applications
                        </Link>
                        <Link href="/admin/dealers" className="text-lg font-medium hover:text-primary flex items-center gap-2">
                          <Store className="w-5 h-5" />
                          Admin: Dealers
                        </Link>
                      </>
                    )}
                  </>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
