import * as React from "react"
// import { NavLink } from "react-router";
import { cn } from "cn"
import LogoMark from '../../assets/logo_mark.png'
import LogoText1 from '../../assets/logo_text_1.png'
import { Button } from './button'
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger, } from './navigation-menu'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from './dropdown-menu'
import { Link } from 'react-router'

function Header({
    className,
    size = "default",
    ...props
}) {
    return (
        <header className="dark relative z-50 w-full bg-[rgb(0,0,0)] text-[rgb(255,255,255)] h-[72px] px-4 flex items-center justify-between">

            <div className="flex flex-row items-center gap-5 mr-10">
                <Link to="/" className="shrink-0">
                    <img src={LogoMark} alt="Logo mark" className="h-[64px] w-auto transition-transform duration-700 ease-out hover:rotate-[360deg] hover:ease-in-out"/>
                </Link>
                <Link to="/" className="shrink-0">
                    <div className="bg-[rgb(32,32,32)] min-w-max ">
                        <img src={LogoText1} alt="Logo text" className="h-[35px] sm:h-[48px] w-auto object-contain" />
                    </div>
                </Link>
            </div>

            <div>

            {/* Navigation bar shown on desktop (i.e. large screens) */}
            <div className="hidden md:block">
                <NavigationMenu>
                    <NavigationMenuList>

                        <NavigationMenuItem>
                            <NavigationMenuLink render={<Link to="/ontherun" />} className="cursor-pointer">
                                Reportar lotação agora
                            </NavigationMenuLink>
                        </NavigationMenuItem>

                        <NavigationMenuItem>
                            <NavigationMenuLink render={<Link to="/latereport" />} className="cursor-pointer">
                                Reportar sobre uma linha
                            </NavigationMenuLink>
                        </NavigationMenuItem>

                        <NavigationMenuItem>
                            <NavigationMenuLink render={<Link to="/searchline" />} className="cursor-pointer">
                                Visualizar uma linha
                            </NavigationMenuLink>
                        </NavigationMenuItem>

                        <NavigationMenuItem>
                            <NavigationMenuLink render={<Link to="/generalmap" />} className="cursor-pointer">
                                Visualizar mapa da cidade
                            </NavigationMenuLink>
                        </NavigationMenuItem>

                    </NavigationMenuList>
                </NavigationMenu>
            </div>
        

            {/* Navigation bar shown on mobile (i.e. smaller screens) */}
            <div className="md:hidden">
                <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" />}>
                        ☰
                    </DropdownMenuTrigger>

                    <DropdownMenuContent className="w-[200px]">

                        <DropdownMenuGroup>
                            <DropdownMenuItem render={<Link to="/ontherun" />} className="cursor-pointer">
                                Reportar lotação agora
                            </DropdownMenuItem>
                            <DropdownMenuItem render={<Link to="/latereport" />} className="cursor-pointer">
                                Reportar informações sobre uma linha
                            </DropdownMenuItem>
                            <DropdownMenuItem render={<Link to="/searchline" />} className="cursor-pointer">
                                Visualizar uma linha
                            </DropdownMenuItem>
                            <DropdownMenuItem render={<Link to="/generalmap" />} className="cursor-pointer">
                                Visualizar mapa da cidade
                            </DropdownMenuItem>
                        </DropdownMenuGroup>

                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            </div>
        </header>    
    )
}

export { Header }